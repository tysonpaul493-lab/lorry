<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        if ($user->status === 'blocked' || $user->status === 'suspended') {
            return response()->json(['message' => 'Account is suspended or blocked.'], 403);
        }

        if (! $user->hasAnyRole($roles)) {
            return response()->json([
                'message' => 'Forbidden: role authorization failed.',
                'required_roles' => $roles,
            ], 403);
        }

        return $next($request);
    }
}
