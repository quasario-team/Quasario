<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// A SMALL card of an event, for lists (my events, public events, admin list).
// Needs: city, profile and page (its cover is the picture when the owner chose no card picture).
class EventCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $page = $this->page;
        $cover = $this->card_image ?? $page?->thumb_path ?? $page?->header_path;

        return [
            'id' => $this->id,
            'name' => $this->name,
            // "2026-12-05" (a day, without hours).
            'start_date' => $this->start_date->toDateString(),
            'end_date' => $this->end_date->toDateString(),
            'city' => ['id' => $this->city->id, 'name' => $this->city->name],
            // The picture of the card: the card picture, else the picture / cover of the event page.
            'image' => $cover ? '/storage/' . $cover : null,
            // The card picture the owner chose (null = use image).
            'card_image' => $this->card_image ? '/storage/' . $this->card_image : null,
            'status' => $this->status,
            'owner' => [
                'id' => $this->profile->id,
                'display_name' => $this->profile->display_name,
                'is_verified' => $this->profile->is_verified,
            ],
        ];
    }
}
