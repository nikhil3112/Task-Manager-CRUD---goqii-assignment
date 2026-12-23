<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_and_receives_user_role_token(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Test Developer',
            'email' => 'dev@example.com',
            'password' => 'Secret@123',
            'password_confirmation' => 'Secret@123',
        ]);

        $response->assertCreated()
            ->assertJsonStructure([
                'user' => ['id', 'name', 'email', 'role'],
                'token',
                'token_type',
                'expires_at',
            ])
            ->assertJsonPath('user.role', Role::USER);

        $this->assertDatabaseHas('users', [
            'email' => 'dev@example.com',
        ]);
    }

    public function test_user_can_login_and_fetch_profile_and_logout(): void
    {
        $user = User::factory()->create([
            'email' => 'nikhil@example.com',
            'password' => Hash::make('Password123'),
        ]);

        $badLogin = $this->postJson('/api/auth/login', [
            'email' => 'nikhil@example.com',
            'password' => 'wrong-pass',
        ]);
        $badLogin->assertUnauthorized();

        $login = $this->postJson('/api/auth/login', [
            'email' => 'nikhil@example.com',
            'password' => 'Password123',
        ]);

        $login->assertOk();
        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.role', Role::USER);

        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_expired_token_is_rejected_with_401(): void
    {
        $user = User::factory()->create();
        $newToken = $user->createToken('expired', ['*'], now()->subMinute());

        $this->withToken($newToken->plainTextToken)
            ->getJson('/api/tasks')
            ->assertUnauthorized();
    }
}
