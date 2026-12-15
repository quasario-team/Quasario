<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

// The FULL event: the card + the description, the place and all the posts.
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
            'posts' => $this->posts->map(fn($post) => [
                'id' => $post->id,
                'image' => '/storage/' . $post->image_path,
                'text' => $post->text,
                'created_at' => $post->created_at,
            ])->values(),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
