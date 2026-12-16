<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;

// PATCH /me/pages/{page}/blocks/{block}/items/{item} : the words under a picture.
class UpdateBlockItemRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'nullable', 'string', 'max:100'],
            'text' => ['sometimes', 'nullable', 'string', 'max:500'],
            'price' => ['sometimes', 'nullable', 'string', 'max:50'],
            'col_span' => ['sometimes', 'integer', 'between:1,6'],
            'row_span' => ['sometimes', 'integer', 'between:1,12'],
            'col_start' => ['sometimes', 'nullable', 'integer', 'between:1,6'],
            'row_start' => ['sometimes', 'nullable', 'integer', 'between:1,12'],
        ];
    }
}
