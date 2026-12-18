<?php

namespace App\Services;

use App\Jobs\SendPushNotificationJob;
use App\Models\Notification;

class NotificationService
{
    public function notify(
        int $userId,
        string $category,
        string $title,
        string $body,
        array $data = [],
        bool $sendPush = true,
    ): Notification {
        $notification = Notification::create([
            'user_id' => $userId,
            'channel' => 'in_app',
            'category' => $category,
            'title' => $title,
            'body' => $body,
            'data' => $data,
            'created_at' => now(),
        ]);

        if ($sendPush) {
            SendPushNotificationJob::dispatch($userId, $title, $body, $data);
        }

        return $notification;
    }
}
