<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;

// GET /nearest/profiles?latitude=&longitude=&max_km=&verified=&job_category_id=&job_title_id=
// latitude/longitude = where the visitor is now (from the browser). The rest is optional.
class NearestProfilesRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            // Only the providers closer than this (km). Empty = no limit.
            'max_km' => ['nullable', 'numeric', 'min:0.1', 'max:1000'],
            // 1 = only the verified providers (Trust Mark).
            'verified' => ['nullable', 'boolean'],
            'job_category_id' => ['nullable', 'integer', 'exists:job_categories,id'],
            'job_title_id' => ['nullable', 'integer', 'exists:job_titles,id'],
            // Phase 26: skip the first N (0, 10, 20...): the next people when the visitor scrolls.
            'offset' => ['nullable', 'integer', 'min:0', 'max:990'],
        ];
    }
}
