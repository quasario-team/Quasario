<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PageBlockResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'position' => $this->position,
            'layout' => $this->layout,
            'animation' => $this->animation,
            'body' => $this->body,
            'style' => $this->style,
            'prices' => $this->data,
            'look' => $this->look,
            'bg_image' => $this->bg_path ? '/storage/' . $this->bg_path : null,
            'video_url' => $this->video_url,
            'video' => $this->video_path ? '/storage/' . $this->video_path : null,
            'audio' => $this->audio_path ? '/storage/' . $this->audio_path : null,
            'items' => PageBlockItemResource::collection($this->whenLoaded('items', fn() => $this->items, collect())),
        ];
    }
}
