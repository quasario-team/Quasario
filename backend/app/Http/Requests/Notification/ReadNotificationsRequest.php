<?php

namespace App\Http\Requests\Notification;

use App\Http\Requests\ApiFormRequest;

// POST /me/notifications/read  {"ids": [4, 7]}  or  {}  (no ids = all of them).
class ReadNotificationsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'ids' => ['nullable', 'array', 'max:100'],
            'ids.*' => ['integer'],
        ];
    }
}
