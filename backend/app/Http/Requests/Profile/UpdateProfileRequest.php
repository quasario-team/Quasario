<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

// "Edit a profile" (PATCH /me/profiles/{id}). Every field is optional:
// only the sent fields change. To change the job, send the category AND the title.
class UpdateProfileRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'display_name' => ['sometimes', 'required', 'string', 'max:100'],
            'job_category_id' => ['required_with:job_title_id', 'integer', 'exists:job_categories,id'],
            'job_title_id' => [
                'required_with:job_category_id',
                'integer',
                Rule::exists('job_titles', 'id')->where('job_category_id', $this->input('job_category_id')),
            ],
            'city_id' => ['sometimes', 'required', 'integer', 'exists:cities,id'],
            // Optional: an area of the new city (if city_id is sent) or of the profile's city now.
            'area_id' => ['sometimes', 'nullable', 'integer', Rule::exists('areas', 'id')->where('city_id', $this->cityForArea())],
            'bio' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'study' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'experience' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ];
    }

    // The city the area must belong to: the sent city, else the city the profile has now.
    private function cityForArea(): ?int
    {
        if ($this->filled('city_id')) {
            return (int) $this->input('city_id');
        }

        $profile = $this->user()?->profiles()->find($this->route('profile'));

        return $profile?->city_id;
    }
}
