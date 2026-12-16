<?php

namespace App\Http\Requests\Event;

use App\Http\Requests\ApiFormRequest;

// GET /map/events?south=&west=&north=&east=&city_id=
// The 4 sides of the part of the map on the screen (the same as /map/profiles).
class MapEventsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'south' => ['required', 'numeric', 'between:-90,90'],
            'north' => ['required', 'numeric', 'between:-90,90', 'gte:south'],
            'west' => ['required', 'numeric', 'between:-180,180'],
            'east' => ['required', 'numeric', 'between:-180,180', 'gte:west'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
        ];
    }
}
