<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Blocks suspended accounts on every request, even if they still hold a token
 * that was created before the suspension.
 */
class EnsureAccountIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->isActive()) {
            $user->revokeAccess();

            return response()->json([
                'success' => false,
                'message' => 'Your account has been suspended. Please contact TaskBridge support.',
            ], 403);
        }

        return $next($request);
    }
}
