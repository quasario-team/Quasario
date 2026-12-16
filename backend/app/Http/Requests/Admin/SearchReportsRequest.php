<?php

namespace App\Http\Requests\Admin;

use App\Http\Requests\ApiFormRequest;

// GET /admin/reports?status=pending|dismissed&page=  Every filter is optional.
class SearchReportsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['nullable', 'in:pending,dismissed'],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
