<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

// One event pin on the map: the small card of the event plus where it is.
class MapEventResource extends EventCardResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
        ];
    }
}
