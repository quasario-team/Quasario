<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One Trust Mark request as the ADMIN sees it: the profile card, its account, and the answer.
// The ID photo path is NOT here: the admin page loads the photo from its own admin-only link.
class AdminVerificationRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status,
            'created_at' => $this->created_at,
            'reviewed_at' => $this->reviewed_at,
            // Who answered (null while pending, or if that admin was deleted).
            'reviewer' => $this->reviewer ? ['id' => $this->reviewer->id, 'username' => $this->reviewer->username] : null,
            'profile' => new ProfileCardResource($this->profile),
            // The account behind the profile, so the admin can compare the name on the ID.
            'account' => [
                'id' => $this->profile->user->id,
                'username' => $this->profile->user->username,
                'email' => $this->profile->user->email,
            ],
        ];
    }
}
