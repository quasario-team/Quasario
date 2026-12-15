<?php

namespace App\Http\Requests\Section;

use App\Http\Requests\ApiFormRequest;

// GET /people?name=sa : find people to invite to a section.
class SearchPeopleRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // At least 2 letters, so one letter does not return half of the site.
            'name' => ['required', 'string', 'min:2', 'max:100'],
        ];
    }
}
