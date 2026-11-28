<?php

use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsureUserHasRole;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\MethodNotAllowedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => EnsureUserHasRole::class,
            'active' => EnsureAccountIsActive::class,
        ]);

        // This Laravel app is an API only (the frontend is a separate HTML/CSS/JS folder),
        // so unauthenticated requests get a JSON 401 instead of a redirect to a login page.
        $middleware->redirectGuestsTo(fn (Request $request) => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Every /api error uses the same JSON shape: { success: false, message, errors? }
        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null; // normal Laravel handling for web pages
            }

            if ($e instanceof ValidationException) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed.',
                    'errors' => $e->errors(),
                ], 422);
            }

            [$status, $message] = match (true) {
                $e instanceof AuthenticationException => [401, 'Your session has expired. Please log in again.'],
                $e instanceof TokenMismatchException => [419, 'Your session has expired. Please refresh the page.'],
                $e instanceof AuthorizationException, $e instanceof AccessDeniedHttpException => [403, 'You do not have permission to perform this action.'],
                $e instanceof ModelNotFoundException => [404, 'The requested resource was not found.'],
                $e instanceof NotFoundHttpException => [404, 'The requested resource was not found.'],
                $e instanceof MethodNotAllowedHttpException => [405, 'This method is not allowed for this endpoint.'],
                $e instanceof ThrottleRequestsException => [429, 'Too many attempts. Please wait a moment and try again.'],
                $e instanceof HttpExceptionInterface => [$e->getStatusCode(), $e->getMessage() ?: 'Request failed.'],
                default => [500, config('app.debug') ? $e->getMessage() : 'An unexpected server error occurred.'],
            };

            // Laravel wraps "model not found" in a NotFoundHttpException.
            if ($e instanceof NotFoundHttpException && $e->getPrevious() instanceof ModelNotFoundException) {
                $message = 'The requested resource was not found.';
            }

            $headers = $e instanceof HttpExceptionInterface ? $e->getHeaders() : [];

            return response()->json(['success' => false, 'message' => $message], $status, $headers);
        });
    })->create();
