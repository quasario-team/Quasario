<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;

// POST /me/pages/{page}/blocks/{block}/items : one picture with an optional title, text and price.
class StoreBlockItemRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:20480'],
            'title' => ['nullable', 'string', 'max:100'],
            'text' => ['nullable', 'string', 'max:500'],
            'price' => ['nullable', 'string', 'max:50'],
            'col_start' => ['nullable', 'integer', 'between:1,6'],
            'row_start' => ['nullable', 'integer', 'between:1,12'],
            'col_span' => ['nullable', 'integer', 'between:1,6'],
            'row_span' => ['nullable', 'integer', 'between:1,12'],
        ];
    }
}
