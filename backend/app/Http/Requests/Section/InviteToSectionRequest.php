<?php

namespace App\Http\Requests\Section;

use App\Http\Requests\ApiFormRequest;

// POST /me/profiles/{profile}/sections/{section}/invitations : which profile we invite.
class InviteToSectionRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // Only the number here; the controller checks that the profile exists and is not banned.
            'profile_id' => ['required', 'integer'],
        ];
    }
}
