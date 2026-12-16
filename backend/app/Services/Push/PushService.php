<?php

namespace App\Services\Push;

use App\Models\DeviceToken;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Throwable;

// Sends a saved notification to every browser of its account (Firebase Cloud Messaging).
// It never throws: if Firebase is off or fails, the request that made the notification still works.
class PushService
{
    public function __construct(private FirebaseMessaging $firebase) {}

    public function push(Notification $notification): int
    {
        try {
            if (! $this->firebase->isConfigured()) {
                return 0;
            }

            $user = User::find($notification->user_id);
            if (! $user || $user->isBanned()) {
                return 0; // a banned account gets no push
            }

            $sent = 0;
            $devices = DeviceToken::where('user_id', $user->id)->get();

            foreach ($devices as $device) {
                $result = $this->firebase->send($device->token, $this->payload($notification, $device->locale));

                if ($result === PushResult::Sent) {
                    $sent++;
                    $device->forceFill(['last_used_at' => now()])->save();
                } elseif ($result === PushResult::InvalidToken) {
                    $device->delete();
                }
            }

            return $sent;
        } catch (Throwable $error) {
            Log::warning('Firebase push failed: ' . $error->getMessage());

            return 0;
        }
    }

    private function payload(Notification $notification, string $locale): array
    {
        $data = $notification->data ?? [];

        return [
            'notification_id' => $notification->id,
            'type' => $notification->type->value,
            'title' => PushTexts::title($locale),
            'body' => PushTexts::body($notification->type, $data, $locale),
            'link' => PushTexts::link($notification->type, $data),
            'profile_id' => $notification->profile_id ?? '',
        ];
    }
}
