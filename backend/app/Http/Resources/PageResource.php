<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// A whole page: its blocks in order, and the file box (only when it is on).
class PageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'profile_id' => $this->profile_id,
            'title' => $this->title,
            'has_file_box' => $this->has_file_box,
            'header' => $this->header_path ? '/storage/' . $this->header_path : null,
            'thumb' => $this->thumb_path ? '/storage/' . $this->thumb_path : null,
            'background' => [
                'kind' => $this->bg_kind ?? 'none',
                'url' => $this->bg_path ? '/storage/' . $this->bg_path : null,
                'style' => $this->bg_style,
            ],
            'theme' => $this->theme,
            'cover_layers' => $this->cover_layers ?? [],
            // A page that is the design of an event: the event's dates and place.
            'event' => $this->event_id ? [
                'id' => $this->event->id,
                'name' => $this->event->name,
                'start_date' => $this->event->start_date?->toDateString(),
                'end_date' => $this->event->end_date?->toDateString(),
                'latitude' => $this->event->latitude,
                'longitude' => $this->event->longitude,
                'status' => $this->event->status,
            ] : null,
            'blocks' => PageBlockResource::collection($this->blocks),
            'folders' => $this->has_file_box ? PageFolderResource::collection($this->folders) : [],
            // Only the owner's own screens (/me/...) get the number of visits.
            'views_count' => $this->when($request->is('*/me/*'), (int) $this->views_count),
            'updated_at' => $this->updated_at,
        ];
    }
}
