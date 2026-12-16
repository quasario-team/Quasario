<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// A page in a list: its title and a small picture (the first picture of the page, if any).
class PageSummaryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'cover' => $this->thumb_path
                ? '/storage/' . $this->thumb_path
                : ($this->cover_path ? '/storage/' . $this->cover_path : null),
            'blocks_count' => (int) ($this->blocks_count ?? 0),
            'updated_at' => $this->updated_at,
        ];
    }
}
