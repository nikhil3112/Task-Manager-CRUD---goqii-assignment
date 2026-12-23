<?php

namespace Tests\Feature;

use App\Models\AdminAuditLog;
use App\Models\Task;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_requests_return_401(): void
    {
        $this->getJson('/api/tasks')->assertUnauthorized();
        $this->postJson('/api/tasks', ['title' => 'Test'])->assertUnauthorized();
    }

    public function test_user_can_crud_own_tasks_with_filtering_and_pagination(): void
    {
        $user = User::factory()->create();
        Task::factory()->count(4)->create(['user_id' => $user->id, 'status' => 'todo']);
        Task::factory()->count(3)->create(['user_id' => $user->id, 'status' => 'done']);

        Sanctum::actingAs($user);

        $create = $this->postJson('/api/tasks', [
            'title' => 'Write unit tests',
            'description' => 'Cover task endpoints',
            'status' => 'in-progress',
            'priority' => 'high',
            'due_date' => '2026-12-30',
        ]);

        $create->assertCreated()
            ->assertJsonPath('data.title', 'Write unit tests')
            ->assertJsonPath('data.user_id', $user->id);

        $taskId = $create->json('data.id');

        $filtered = $this->getJson('/api/tasks?status=todo&per_page=2&page=2');
        $filtered->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 4)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('summary.total', 8)
            ->assertJsonPath('summary.todo', 4)
            ->assertJsonPath('summary.done', 3)
            ->assertJsonPath('summary.in-progress', 1);

        $this->patchJson("/api/tasks/{$taskId}", [
            'status' => 'done',
            'priority' => 'low',
        ])->assertOk()
            ->assertJsonPath('data.status', 'done')
            ->assertJsonPath('data.priority', 'low');

        $this->deleteJson("/api/tasks/{$taskId}")
            ->assertOk();

        $this->assertDatabaseMissing('tasks', ['id' => $taskId]);
    }

    public function test_validation_returns_422_for_invalid_task_payload(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/tasks', [
            'title' => '',
            'status' => 'unknown',
            'priority' => 'urgent',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'status', 'priority']);
    }

    public function test_regular_user_cannot_access_other_users_tasks_or_admin_routes(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();
        $taskOfB = Task::factory()->create(['user_id' => $userB->id]);

        Sanctum::actingAs($userA);

        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/tasks/{$taskOfB->id}")->assertForbidden();
        $this->patchJson("/api/tasks/{$taskOfB->id}", ['status' => 'done'])->assertForbidden();
        $this->deleteJson("/api/tasks/{$taskOfB->id}")->assertForbidden();
        $this->postJson('/api/tasks', [
            'title' => 'Cross assign attempt',
            'user_id' => $userB->id,
        ])->assertForbidden();

        $this->getJson('/api/admin/users')->assertForbidden();
        $this->getJson('/api/admin/audit-logs')->assertForbidden();
    }

    public function test_admin_can_manage_all_tasks_and_records_audit_logs(): void
    {
        $admin = User::factory()->admin()->create();
        $user = User::factory()->create();
        $task = Task::factory()->create([
            'user_id' => $user->id,
            'status' => 'todo',
            'title' => 'Original Title',
        ]);

        Sanctum::actingAs($admin);

        $this->getJson('/api/tasks')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.owner.id', $user->id);

        $this->patchJson("/api/tasks/{$task->id}", [
            'status' => 'in-progress',
        ])->assertOk()
            ->assertJsonPath('data.status', 'in-progress');

        $this->assertDatabaseHas('admin_audit_logs', [
            'admin_id' => $admin->id,
            'task_id' => $task->id,
            'target_user_id' => $user->id,
            'action' => 'task.updated',
        ]);

        $this->deleteJson("/api/tasks/{$task->id}")->assertOk();

        $this->assertSame(2, AdminAuditLog::count());

        $this->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonCount(2, 'data');

        $this->getJson('/api/admin/audit-logs')
            ->assertOk()
            ->assertJsonCount(2, 'data');
    }

    public function test_database_seeder_populates_roles_users_and_tasks(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertDatabaseHas('roles', ['name' => 'admin']);
        $this->assertDatabaseHas('roles', ['name' => 'user']);
        $this->assertDatabaseHas('users', ['email' => 'admin@example.com']);
        $this->assertDatabaseHas('users', ['email' => 'nikhil@example.com']);
        $this->assertGreaterThanOrEqual(7, Task::count());
    }
}
