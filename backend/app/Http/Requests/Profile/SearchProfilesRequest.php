<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;

// GET /profiles?q=&city_id=&job_category_id=&job_title_id=&page=
// Every filter is optional: no filter = all profiles.
class SearchProfilesRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
            'job_category_id' => ['nullable', 'integer', 'exists:job_categories,id'],
            'job_title_id' => ['nullable', 'integer', 'exists:job_titles,id'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
