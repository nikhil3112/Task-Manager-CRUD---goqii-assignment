<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $adminRole = Role::firstOrCreate(
            ['name' => Role::ADMIN],
            ['description' => 'Administrator with access to all users and tasks']
        );

        $userRole = Role::firstOrCreate(
            ['name' => Role::USER],
            ['description' => 'Standard user managing own tasks']
        );

        $admin = User::updateOrCreate(
            ['email' => 'admin@example.com'],
            [
                'name' => 'Admin User',
                'password' => Hash::make('Admin@123'),
                'role_id' => $adminRole->id,
                'email_verified_at' => now(),
            ]
        );

        $nikhil = User::updateOrCreate(
            ['email' => 'nikhil@example.com'],
            [
                'name' => 'Nikhil Anande',
                'password' => Hash::make('User@123'),
                'role_id' => $userRole->id,
                'email_verified_at' => now(),
            ]
        );

        $priya = User::updateOrCreate(
            ['email' => 'priya@example.com'],
            [
                'name' => 'Priya Sharma',
                'password' => Hash::make('User@123'),
                'role_id' => $userRole->id,
                'email_verified_at' => now(),
            ]
        );

        if (Task::count() > 0) {
            return;
        }

        $sampleTasks = [
            [
                'user_id' => $nikhil->id,
                'title' => 'Finalize MySQL indexing for tasks list',
                'description' => 'Verify composite index (user_id, status, due_date) with EXPLAIN output.',
                'status' => 'in-progress',
                'priority' => 'high',
                'due_date' => now()->addDays(2)->toDateString(),
            ],
            [
                'user_id' => $nikhil->id,
                'title' => 'Add pagination controls on task table',
                'description' => 'Hook Prev/Next buttons to meta.current_page and meta.last_page.',
                'status' => 'done',
                'priority' => 'medium',
                'due_date' => now()->subDay()->toDateString(),
            ],
            [
                'user_id' => $nikhil->id,
                'title' => 'Write feature tests for 401 and 403 responses',
                'description' => 'Ensure regular users cannot read or modify tasks owned by others.',
                'status' => 'todo',
                'priority' => 'high',
                'due_date' => now()->addDays(4)->toDateString(),
            ],
            [
                'user_id' => $nikhil->id,
                'title' => 'Review CORS configuration for Vite dev server',
                'description' => 'Confirm Authorization header works cleanly from localhost:5173.',
                'status' => 'todo',
                'priority' => 'low',
                'due_date' => now()->addDays(6)->toDateString(),
            ],
            [
                'user_id' => $priya->id,
                'title' => 'Prepare sprint backlog items',
                'description' => 'Prioritize open bug fixes before release.',
                'status' => 'todo',
                'priority' => 'medium',
                'due_date' => now()->addDays(3)->toDateString(),
            ],
            [
                'user_id' => $priya->id,
                'title' => 'Audit API validation error messages',
                'description' => 'Make sure 422 field errors render cleanly on forms.',
                'status' => 'in-progress',
                'priority' => 'high',
                'due_date' => now()->addDays(1)->toDateString(),
            ],
            [
                'user_id' => $admin->id,
                'title' => 'Configure staging database backup schedule',
                'description' => 'Daily mysqldump cron job with 14-day retention.',
                'status' => 'todo',
                'priority' => 'medium',
                'due_date' => now()->addDays(5)->toDateString(),
            ],
        ];

        foreach ($sampleTasks as $task) {
            Task::create($task);
        }
    }
}
