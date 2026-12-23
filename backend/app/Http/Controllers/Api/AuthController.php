<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function register(RegisterRequest $request): JsonResponse
    {
        $userRole = Role::firstOrCreate(
            ['name' => Role::USER],
            ['description' => 'Standard user managing own tasks']
        );

        $user = User::create([
            'name' => $request->string('name')->trim()->toString(),
            'email' => $request->string('email')->lower()->trim()->toString(),
            'password' => Hash::make($request->input('password')),
            'role_id' => $userRole->id,
        ]);

        $user->setRelation('role', $userRole);

        return $this->issueTokenResponse($user, 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $email = $request->string('email')->lower()->trim()->toString();
        $user = User::with('role:id,name')->where('email', $email)->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            return response()->json([
                'message' => 'Invalid email or password.',
            ], 401);
        }

        return $this->issueTokenResponse($user, 200);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('role:id,name');

        return response()->json([
            'user' => $this->formatUser($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    private function issueTokenResponse(User $user, int $status): JsonResponse
    {
        $ttlMinutes = (int) config('sanctum.expiration', 120);
        $expiresAt = now()->addMinutes($ttlMinutes > 0 ? $ttlMinutes : 120);
        $token = $user->createToken('web-client', ['*'], $expiresAt)->plainTextToken;

        return response()->json([
            'user' => $this->formatUser($user),
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
        ], $status);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role?->name ?? Role::USER,
        ];
    }
}
