<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;

// POST / PATCH a folder of the file box.
class SaveFolderRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
        ];
    }
}
