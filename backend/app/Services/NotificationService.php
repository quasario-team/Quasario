<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Models\Notification;
use App\Models\Profile;
use App\Models\User;
use App\Services\Push\PushService;
use Illuminate\Support\Facades\DB;

// The ONE place that creates notifications. Sections, endorsements, events ... all call it.
// Firebase: after the database transaction is saved, the same notification goes as a push
// to the browsers of the account (nothing is pushed if the transaction is rolled back).
class NotificationService
{
    public function __construct(private PushService $push) {}

    // To one profile (it shows when that profile is the active one).
    public function send(Profile $to, NotificationType $type, array $data = []): Notification
    {
        return $this->store([
            'user_id' => $to->user_id,
            'profile_id' => $to->id,
            'type' => $type,
            'data' => $data,
        ]);
    }

    // To the whole account (it shows in every profile), e.g. "your account was banned".
    public function sendToAccount(User $to, NotificationType $type, array $data = []): Notification
    {
        return $this->store([
            'user_id' => $to->id,
            'profile_id' => null,
            'type' => $type,
            'data' => $data,
        ]);
    }

    private function store(array $attributes): Notification
    {
        $notification = Notification::create($attributes);

        DB::afterCommit(fn() => $this->push->push($notification));

        return $notification;
    }
}
