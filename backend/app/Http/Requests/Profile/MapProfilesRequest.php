<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;

// GET /map/profiles?south=&west=&north=&east=&q=&city_id=&job_category_id=&job_title_id=
// south/west/north/east = the 4 sides of the part of the map that is on the screen.
// The other filters are the same as the search (all optional).
class MapProfilesRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // Latitude goes from -90 (south pole) to 90 (north pole).
            'south' => ['required', 'numeric', 'between:-90,90'],
            'north' => ['required', 'numeric', 'between:-90,90', 'gte:south'],
            // Longitude goes from -180 to 180.
            'west' => ['required', 'numeric', 'between:-180,180'],
            'east' => ['required', 'numeric', 'between:-180,180', 'gte:west'],

            'q' => ['nullable', 'string', 'max:100'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
            // An area of the city (the home search shows it after a city is chosen).
            'area_id' => ['nullable', 'integer', 'exists:areas,id'],
            'job_category_id' => ['nullable', 'integer', 'exists:job_categories,id'],
            'job_title_id' => ['nullable', 'integer', 'exists:job_titles,id'],
        ];
    }
}
