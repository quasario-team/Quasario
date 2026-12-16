<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// A SMALL card of a profile, for lists (search results, saved profiles).
// The full page comes from PublicProfileResource when the visitor opens the card.
class ProfileCardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'display_name' => $this->display_name,
            'job_title' => [
                'id' => $this->jobTitle->id,
                'name' => $this->jobTitle->name,
                'job_category' => [
                    'id' => $this->jobTitle->jobCategory->id,
                    'name' => $this->jobTitle->jobCategory->name,
                ],
            ],
            'city' => ['id' => $this->city->id, 'name' => $this->city->name],
            // The area inside the city, or null when the owner did not choose one.
            'area' => $this->area_id ? ['id' => $this->area->id, 'name' => $this->area->name] : null,
            'profile_image' => $this->profile_image ? '/storage/' . $this->profile_image : null,
            // Phase 17: the picture to show: its own, or the default picture of its job field.
            'display_image' => $this->profile_image
                ? '/storage/' . $this->profile_image
                : $this->jobTitle->jobCategory->defaultImageUrl(),
            // Phase 23: the cover shows (faded) on the card when the mouse is over it.
            'cover_image' => $this->cover_image ? '/storage/' . $this->cover_image : null,
            // Phase 26: the big picture of the card, picked by the owner (null = a colour).
            'card_image' => $this->card_image ? '/storage/' . $this->card_image : null,
            'is_verified' => $this->is_verified,
            // Phase 5: only where the list asked for them (the search). Other lists do not have them.
            // The average of the stars (1 decimal), or null when there is no endorsement yet.
            'rating_average' => $this->whenHas(
                'endorsements_avg_rating',
                fn($average) => $average === null ? null : round((float) $average, 1),
            ),
            'endorsements_count' => $this->whenCounted('endorsements'),
        ];
    }
}
