<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Shared helpers so every API endpoint returns the same JSON shape:
 * { "success": bool, "message": string, "data": mixed }
 */
abstract class ApiController extends Controller
{
    protected function success(mixed $data = null, string $message = 'OK', int $status = 200): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $status);
    }

    protected function error(string $message, int $status = 400, array $errors = []): JsonResponse
    {
        $body = ['success' => false, 'message' => $message];
        if ($errors) {
            $body['errors'] = $errors;
        }

        return response()->json($body, $status);
    }

    /**
     * Converts a Laravel paginator into { items: [...], meta: {...} } and lets the
     * caller transform each row (so we never leak hidden columns).
     */
    protected function paginated(LengthAwarePaginator $paginator, callable $transform, array $extra = []): array
    {
        return array_merge([
            'items' => collect($paginator->items())->map($transform)->values(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
            ],
        ], $extra);
    }

    /** Page size from the query string, limited to a sensible range. */
    protected function perPage(Request $request, int $default = 10): int
    {
        return max(5, min(50, (int) $request->query('per_page', $default)));
    }

    /** Escapes % and _ so user search text is treated literally in LIKE queries. */
    protected function like(?string $value): string
    {
        return '%'.addcslashes(trim((string) $value), '%_\\').'%';
    }

    protected function iso($date): ?string
    {
        return $date ? $date->toIso8601String() : null;
    }
}
