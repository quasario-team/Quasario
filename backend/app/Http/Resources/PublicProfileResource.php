<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// What a VISITOR sees of a profile (phase 3, feature 9).
// No private data: no user_id, no is_active, nothing from the account (email, phone).
class PublicProfileResource extends JsonResource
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
            'cover_image' => $this->cover_image ? '/storage/' . $this->cover_image : null,
            'bio' => $this->bio,
            'study' => $this->study,
            'experience' => $this->experience,
            'is_verified' => $this->is_verified,
            'social_links' => $this->socialLinks->map(fn($link) => [
                'platform' => $link->platform,
                'url' => $link->url,
            ])->values(),
            'gallery' => GalleryImageResource::collection($this->galleryImages),
            'location' => $this->location ? new LocationResource($this->location) : null,
            // Phase 4: "Our team" and "Contacts" boxes, each with its member cards.
            'sections' => SectionResource::collection($this->sections),
            // Phase 5: the stars and the endorsements (the controller already hid the banned endorsers).
            'rating' => [
                'average' => $this->endorsements->isEmpty() ? null : round($this->endorsements->avg('rating'), 1),
                'count' => $this->endorsements->count(),
            ],
            'endorsements' => EndorsementResource::collection($this->endorsements),
        ];
    }
}
