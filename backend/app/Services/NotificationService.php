<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Models\Notification;
use App\Models\Profile;
use App\Models\User;

// The ONE place that creates notifications. Sections, endorsements, events ... all call it.
class NotificationService
{
    // To one profile (it shows when that profile is the active one).
    public function send(Profile $to, NotificationType $type, array $data = []): Notification
    {
        return Notification::create([
            'user_id' => $to->user_id,
            'profile_id' => $to->id,
            'type' => $type,
            'data' => $data,
        ]);
    }

    // To the whole account (it shows in every profile), e.g. "your account was banned".
    public function sendToAccount(User $to, NotificationType $type, array $data = []): Notification
    {
        return Notification::create([
            'user_id' => $to->id,
            'profile_id' => null,
            'type' => $type,
            'data' => $data,
        ]);
    }
}
