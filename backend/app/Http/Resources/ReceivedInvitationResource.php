<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// An invitation as the INVITED profile sees it: which section, and from whom.
class ReceivedInvitationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'section' => [
                'id' => $this->section->id,
                'name' => $this->section->name,
                'type' => $this->section->type->value,
            ],
            // The profile that owns the section (a small card).
            'from' => new ProfileCardResource($this->section->profile),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
