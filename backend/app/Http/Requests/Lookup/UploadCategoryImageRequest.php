<?php

namespace App\Http\Requests\Lookup;

use App\Http\Requests\ApiFormRequest;

// POST /admin/job-categories/{category}/image : the default card picture of a job field.
// A real picture (jpg, png or webp), at most 20 MB, like the profile pictures.
class UploadCategoryImageRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:20480'],
        ];
    }
}
