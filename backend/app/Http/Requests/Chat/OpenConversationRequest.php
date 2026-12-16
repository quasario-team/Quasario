<?php

namespace App\Http\Requests\Chat;

use App\Http\Requests\ApiFormRequest;

// POST /api/v1/me/conversations : the profile I want to talk to.
class OpenConversationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'profile_id' => ['required', 'integer', 'min:1'],
        ];
    }
}
