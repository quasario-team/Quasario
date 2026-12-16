<?php

namespace App\Http\Requests\Lookup;

use App\Http\Requests\ApiFormRequest;
use App\Models\Area;
use Illuminate\Validation\Rule;

// POST /admin/cities/{city}/areas and PATCH /admin/areas/{area}.
// The same area name may exist in two cities, but only once in the same city.
class SaveAreaRequest extends ApiFormRequest
{
    public function rules(): array
    {
        $areaId = $this->route('area'); // null when we add a new area
        // New area: the city is in the address. Rename: the city of that area.
        $cityId = $this->route('city') ?? Area::whereKey($areaId)->value('city_id');

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('areas', 'name')->where('city_id', $cityId)->ignore($areaId),
            ],
            // Phase 28: the English name (empty = the Arabic name is shown in English too).
            'name_en' => ['nullable', 'string', 'max:100'],
        ];
    }
}
