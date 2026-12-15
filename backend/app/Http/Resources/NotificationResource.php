<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value, // e.g. "section_invitation"
            'data' => $this->data,        // e.g. {"section_id": 3, "section_name": "Team", ...}
            'is_read' => $this->is_read,
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }
}
