<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

// The FULL event: the card + the description, the place and its page (the content).
// Public events and the admin review use it too.
class EventResource extends EventCardResource
{
    public function toArray(Request $request): array
    {
        return [
            ...parent::toArray($request),
            'description' => $this->description,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'page_id' => $this->page?->id,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
