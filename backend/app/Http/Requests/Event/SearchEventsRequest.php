<?php

namespace App\Http\Requests\Event;

use App\Http\Requests\ApiFormRequest;

// GET /events?name=&city_id=&page=  (public) and GET /admin/events?status=&name=
// Every filter is optional.
class SearchEventsRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['nullable', 'string', 'max:100'],
            'city_id' => ['nullable', 'integer', 'exists:cities,id'],
            'status' => ['nullable', 'in:pending,accepted,rejected'], // only the admin list uses it
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }
}
