<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;

// One pin on the map: the same small card as the search, plus where the place is.
class MapProfileResource extends ProfileCardResource
{
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'latitude' => $this->location->latitude,
            'longitude' => $this->location->longitude,
        ];
    }
}
