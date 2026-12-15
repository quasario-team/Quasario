<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// An invitation as the SECTION OWNER sees it: who was invited and when.
class SectionInvitationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status->value, // pending | accepted | rejected
            'profile' => new ProfileCardResource($this->whenLoaded('invitee')),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
