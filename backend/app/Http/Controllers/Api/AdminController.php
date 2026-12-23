<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminController extends Controller
{
    public function users(): JsonResponse
    {
        $countsByUser = DB::table('tasks')
            ->selectRaw('user_id, status, COUNT(*) as total')
            ->groupBy('user_id', 'status')
            ->get()
            ->groupBy('user_id');

        $users = User::with('role:id,name')
            ->select(['id', 'name', 'email', 'role_id', 'created_at'])
            ->orderBy('name')
            ->get()
            ->map(function (User $user) use ($countsByUser) {
                $rows = $countsByUser->get($user->id, collect())->pluck('total', 'status');
                $todo = (int) ($rows['todo'] ?? 0);
                $inProgress = (int) ($rows['in-progress'] ?? 0);
                $done = (int) ($rows['done'] ?? 0);

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role?->name ?? 'user',
                    'task_counts' => [
                        'total' => $todo + $inProgress + $done,
                        'todo' => $todo,
                        'in-progress' => $inProgress,
                        'done' => $done,
                    ],
                ];
            });

        return response()->json([
            'data' => $users,
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        $logs = AdminAuditLog::with([
            'admin:id,name,email',
            'targetUser:id,name,email',
        ])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'data' => $logs->items(),
            'meta' => [
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'per_page' => $logs->perPage(),
                'total' => $logs->total(),
            ],
        ]);
    }
}
