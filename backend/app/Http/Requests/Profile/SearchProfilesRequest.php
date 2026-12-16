<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;

// GET /profiles?q=&city_id=&job_category_id=&job_title_id=&page=&per_page=&seed=
// Every filter is optional: no filter = all profiles.
class SearchProfilesRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
            // An area of the city (the home search shows it after a city is chosen).
            'area_id' => ['nullable', 'integer', 'exists:areas,id'],
            'job_category_id' => ['nullable', 'integer', 'exists:job_categories,id'],
            'job_title_id' => ['nullable', 'integer', 'exists:job_titles,id'],
            'page' => ['nullable', 'integer', 'min:1'],
            // Phase 23: the home page asks for 6 cards a page (one screen); the default stays 12.
            'per_page' => ['nullable', 'integer', 'in:6,12'],
            // Phase 26: a random order that stays the same while the user scrolls
            // (the page makes a new number every time it is opened).
            'seed' => ['nullable', 'integer', 'min:1', 'max:2147483647'],
        ];
    }
}
