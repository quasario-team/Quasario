<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One endorsement as a visitor sees it: who wrote it, the stars, the comment and the work pictures.
class EndorsementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rating' => $this->rating,
            'comment' => $this->comment,
            'created_at' => $this->created_at,
            // The page that received the endorsement.
            'profile_id' => $this->request->requester_profile_id,
            // The person who wrote it, as a small card.
            'endorser' => new ProfileCardResource($this->request->endorser),
            'images' => $this->request->images->map(fn($image) => [
                'id' => $image->id,
                'image' => '/storage/' . $image->image_path,
            ])->values(),
        ];
    }
}
