<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\ProfilePage;

// POST /me/pages/{page}/background : a picture or a moving file (gif, webp, mp4, webm), up to 5 MB.
class StorePageBackgroundRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'file' => [
                'required',
                'file',
                'mimetypes:image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm',
                'max:' . ProfilePage::BACKDROP_MAX_KB,
            ],
            'dim' => ['nullable', 'integer', 'between:0,80'],
        ];
    }
}
