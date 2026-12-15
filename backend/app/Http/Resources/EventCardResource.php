<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// A SMALL card of an event, for lists (my events, public events, admin list).
// Needs: city, profile, and posts (only the first one is used here).
class EventCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $cover = $this->posts->first();

        return [
            'id' => $this->id,
            'name' => $this->name,
            // "2026-12-05" (a day, without hours).
            'start_date' => $this->start_date->toDateString(),
            'end_date' => $this->end_date->toDateString(),
            'city' => ['id' => $this->city->id, 'name' => $this->city->name],
            // The picture of the first post = the cover of the card.
            'image' => $cover ? '/storage/' . $cover->image_path : null,
            'status' => $this->status,
            'owner' => [
                'id' => $this->profile->id,
                'display_name' => $this->profile->display_name,
                'is_verified' => $this->profile->is_verified,
            ],
        ];
    }
}
