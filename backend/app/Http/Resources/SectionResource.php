<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One section with its members (each member = a small profile card).
class SectionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'type' => $this->type->value, // "team" or "contacts"
            'phone' => $this->phone,
            'email' => $this->email,
            // Only when the controller loaded them (so we never make one query per section by mistake).
            'members' => ProfileCardResource::collection($this->whenLoaded('memberProfiles')),
            // Only the owner gets this (the public page does not load it): who is invited and still waiting.
            'pending_invitations' => SectionInvitationResource::collection($this->whenLoaded('pendingInvitations')),
        ];
    }
}
