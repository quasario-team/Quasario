<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProfileResource extends JsonResource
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
            // The database keeps only the file path (profiles/7/abc.png);
            // the browser needs the address: /storage/profiles/7/abc.png
            'profile_image' => $this->profile_image ? '/storage/' . $this->profile_image : null,
            // Phase 17: the picture to show: its own, or the default picture of its job field.
            'display_image' => $this->profile_image
                ? '/storage/' . $this->profile_image
                : $this->jobTitle->jobCategory->defaultImageUrl(),
            'cover_image' => $this->cover_image ? '/storage/' . $this->cover_image : null,
            'card_image' => $this->card_image ? '/storage/' . $this->card_image : null,
            'bio' => $this->bio,
            'study' => $this->study,
            'experience' => $this->experience,
            'is_active' => $this->is_active,
            'is_verified' => $this->is_verified,
            'verified_at' => $this->verified_at,
        ];
    }
}
