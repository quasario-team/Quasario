<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\ProfilePage;

// POST /me/pages/{page}/cover : the cover picture of the page (up to 5 MB).
class StorePageCoverRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'image' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:' . ProfilePage::BACKDROP_MAX_KB],
        ];
    }
}
