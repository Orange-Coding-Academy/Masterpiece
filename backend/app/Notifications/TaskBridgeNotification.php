<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/**
 * One simple notification class for the whole website.
 * It is saved in the "notifications" table (database channel).
 *
 * Example:
 *   $company->notify(new TaskBridgeNotification(
 *       'new_application',
 *       'New application',
 *       'Sara applied for "Logo design".',
 *       '/company/applications?view=12'
 *   ));
 */
class TaskBridgeNotification extends Notification
{
    public function __construct(
        public string $kind,
        public string $title,
        public string $message,
        public ?string $link = null,
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'title' => $this->title,
            'message' => $this->message,
            'link' => $this->link,
        ];
    }
}
