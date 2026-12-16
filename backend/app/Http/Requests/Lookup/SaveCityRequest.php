<?php

namespace App\Http\Requests\Lookup;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

// POST /admin/cities and PATCH /admin/cities/{city} : the name of a city.
class SaveCityRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // Two cities cannot have the same name. On PATCH, the city itself does not count.
            'name' => ['required', 'string', 'max:100', Rule::unique('cities', 'name')->ignore($this->route('city'))],
            // Phase 28: the English name (empty = the Arabic name is shown in English too).
            'name_en' => ['nullable', 'string', 'max:100'],
        ];
    }
}
