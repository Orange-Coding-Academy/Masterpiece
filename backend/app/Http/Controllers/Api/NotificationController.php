<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Notifications of the signed-in user (company, admin or student).
 *
 *   GET   /api/notifications                 list (?filter=unread, pages)
 *   GET   /api/notifications/unread-count    number shown on the bell
 *   PATCH /api/notifications/{id}/read       mark one as read
 *   POST  /api/notifications/read-all        mark all as read
 */
class NotificationController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = $user->notifications(); // newest first

        if ($request->query('filter') === 'unread') {
            $query = $user->unreadNotifications();
        }

        $notifications = $query->paginate($this->perPage($request));

        return $this->success($this->paginated($notifications, fn (DatabaseNotification $n) => $this->row($n), [
            'unread_count' => $user->unreadNotifications()->count(),
        ]));
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->success([
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ]);
    }

    public function markAsRead(Request $request, string $id): JsonResponse
    {
        $notification = $request->user()->notifications()->findOrFail($id);
        $notification->markAsRead();

        return $this->success([
            'notification' => $this->row($notification),
            'unread_count' => $request->user()->unreadNotifications()->count(),
        ], 'Marked as read.');
    }

    public function markAllAsRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications->markAsRead();

        return $this->success(['unread_count' => 0], 'All notifications are marked as read.');
    }

    private function row(DatabaseNotification $notification): array
    {
        return [
            'id' => $notification->id,
            'kind' => $notification->data['kind'] ?? 'info',
            'title' => $notification->data['title'] ?? 'Notification',
            'message' => $notification->data['message'] ?? '',
            'link' => $notification->data['link'] ?? null,
            'read' => $notification->read_at !== null,
            'read_at' => $this->iso($notification->read_at),
            'created_at' => $this->iso($notification->created_at),
        ];
    }
}
