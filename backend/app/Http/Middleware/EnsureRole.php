<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $roleName = $user->role?->name;

        if (! $roleName || ! in_array($roleName, $roles, true)) {
            return response()->json(['message' => 'Forbidden: insufficient permissions.'], 403);
        }

        return $next($request);
    }
}
