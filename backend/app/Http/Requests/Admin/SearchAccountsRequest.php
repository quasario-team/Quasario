<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\ApiFormRequest;

// GET /admin/accounts?q=&status=&page=  Every filter is optional.
class SearchAccountsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,banned'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
