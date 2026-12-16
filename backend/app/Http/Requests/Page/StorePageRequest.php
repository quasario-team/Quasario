<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;

// POST /me/profiles/{profile}/pages : a new page needs only a title.
class StorePageRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:100'],
        ];
    }
}
