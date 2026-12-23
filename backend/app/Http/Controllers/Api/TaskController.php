<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaskRequest;
use App\Http\Requests\UpdateTaskRequest;
use App\Models\AdminAuditLog;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class TaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(Task::STATUSES)],
            'priority' => ['nullable', Rule::in(Task::PRIORITIES)],
            'search' => ['nullable', 'string', 'max:100'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $user = $request->user();
        $perPage = (int) ($filters['per_page'] ?? 10);

        $scopeQuery = Task::query();

        if (! $user->isAdmin()) {
            $scopeQuery->where('user_id', $user->id);
        } elseif (! empty($filters['user_id'])) {
            $scopeQuery->where('user_id', (int) $filters['user_id']);
        }

        if (! empty($filters['priority'])) {
            $scopeQuery->where('priority', $filters['priority']);
        }

        if (! empty($filters['search'])) {
            $term = trim($filters['search']);
            $scopeQuery->where(function ($q) use ($term) {
                $q->where('title', 'like', "%{$term}%")
                    ->orWhere('description', 'like', "%{$term}%");
            });
        }

        $statusCounts = (clone $scopeQuery)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(fn ($count) => (int) $count)
            ->all();

        $listQuery = (clone $scopeQuery)->with('owner:id,name,email');

        if (! empty($filters['status'])) {
            $listQuery->where('status', $filters['status']);
        }

        $tasks = $listQuery
            ->orderByRaw('CASE WHEN due_date IS NULL THEN 1 ELSE 0 END')
            ->orderBy('due_date')
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'data' => $tasks->items(),
            'meta' => [
                'current_page' => $tasks->currentPage(),
                'last_page' => $tasks->lastPage(),
                'per_page' => $tasks->perPage(),
                'total' => $tasks->total(),
                'from' => $tasks->firstItem(),
                'to' => $tasks->lastItem(),
            ],
            'summary' => [
                'total' => array_sum($statusCounts),
                'todo' => $statusCounts['todo'] ?? 0,
                'in-progress' => $statusCounts['in-progress'] ?? 0,
                'done' => $statusCounts['done'] ?? 0,
            ],
        ]);
    }

    public function store(StoreTaskRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        if (! $user->isAdmin() && isset($data['user_id']) && (int) $data['user_id'] !== $user->id) {
            return response()->json([
                'message' => 'You cannot assign tasks to another user.',
            ], 403);
        }

        $ownerId = $user->isAdmin() && isset($data['user_id'])
            ? (int) $data['user_id']
            : $user->id;

        $task = Task::create([
            'user_id' => $ownerId,
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'status' => $data['status'] ?? 'todo',
            'priority' => $data['priority'] ?? 'medium',
            'due_date' => $data['due_date'] ?? null,
        ]);

        if ($user->isAdmin() && $ownerId !== $user->id) {
            $this->recordAudit($user->id, $task->id, $ownerId, 'task.created', [
                'title' => $task->title,
                'status' => $task->status,
                'priority' => $task->priority,
            ]);
        }

        $task->load('owner:id,name,email');

        return response()->json([
            'data' => $task,
        ], 201);
    }

    public function show(Task $task): JsonResponse
    {
        Gate::authorize('view', $task);

        $task->load('owner:id,name,email');

        return response()->json([
            'data' => $task,
        ]);
    }

    public function update(UpdateTaskRequest $request, Task $task): JsonResponse
    {
        Gate::authorize('update', $task);

        $user = $request->user();
        $data = $request->validated();

        if (! $user->isAdmin() && array_key_exists('user_id', $data) && (int) $data['user_id'] !== $task->user_id) {
            return response()->json([
                'message' => 'Only admins can reassign task ownership.',
            ], 403);
        }

        if (! $user->isAdmin()) {
            unset($data['user_id']);
        }

        $originalOwnerId = $task->user_id;
        $before = [
            'title' => $task->title,
            'description' => $task->description,
            'status' => $task->status,
            'priority' => $task->priority,
            'due_date' => $task->due_date?->format('Y-m-d'),
            'user_id' => $task->user_id,
        ];

        $task->fill($data);
        $dirtyFields = array_keys($task->getDirty());
        $task->save();

        if ($user->isAdmin() && ($originalOwnerId !== $user->id || $task->user_id !== $user->id) && ! empty($dirtyFields)) {
            $diff = [];
            foreach ($dirtyFields as $field) {
                $newVal = $field === 'due_date' ? $task->due_date?->format('Y-m-d') : $task->{$field};
                $diff[$field] = [
                    'from' => $before[$field] ?? null,
                    'to' => $newVal,
                ];
            }

            $this->recordAudit($user->id, $task->id, $task->user_id, 'task.updated', $diff);
        }

        $task->load('owner:id,name,email');

        return response()->json([
            'data' => $task,
        ]);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('delete', $task);

        $user = $request->user();
        $taskId = $task->id;
        $ownerId = $task->user_id;
        $snapshot = [
            'title' => $task->title,
            'status' => $task->status,
            'priority' => $task->priority,
        ];

        $task->delete();

        if ($user->isAdmin() && $ownerId !== $user->id) {
            $this->recordAudit($user->id, $taskId, $ownerId, 'task.deleted', $snapshot);
        }

        return response()->json([
            'message' => 'Task deleted successfully.',
        ]);
    }

    private function recordAudit(int $adminId, int $taskId, int $targetUserId, string $action, array $changes): void
    {
        AdminAuditLog::create([
            'admin_id' => $adminId,
            'task_id' => $taskId,
            'target_user_id' => $targetUserId,
            'action' => $action,
            'changes' => $changes,
            'created_at' => now(),
        ]);
    }
}
