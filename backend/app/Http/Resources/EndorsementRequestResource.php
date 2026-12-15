<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One request for an endorsement: who asked, who is asked, the pictures, and the answer.
class EndorsementRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'status' => $this->status->value, // pending | accepted | rejected
            'message' => $this->message, // what the requester wrote to the endorser (null for old requests)
            'requester' => new ProfileCardResource($this->requester),
            'endorser' => new ProfileCardResource($this->endorser),
            'images' => $this->images->map(fn($image) => [
                'id' => $image->id,
                'image' => '/storage/' . $image->image_path,
            ])->values(),
            // The stars and comment, only after "accept" (R2). null before that.
            'endorsement' => $this->whenLoaded('endorsement', fn() => $this->endorsement ? [
                'id' => $this->endorsement->id,
                'rating' => $this->endorsement->rating,
                'comment' => $this->endorsement->comment,
                'created_at' => $this->endorsement->created_at,
            ] : null),
            'created_at' => $this->created_at,
            'responded_at' => $this->responded_at,
        ];
    }
}
