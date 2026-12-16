<?php

namespace App\Http\Requests\Profile;

use App\Http\Requests\ApiFormRequest;

// POST /me/profiles/{profile}/images : the profile picture, the cover picture, the card picture (phase 26), or some of them.
// Each one: a real picture (jpg, png or webp), at most 20 MB (20480 KB).
class UploadProfileImagesRequest extends ApiFormRequest
{
    public function rules(): array
    {
        $picture = ['image', 'mimes:jpg,jpeg,png,webp', 'max:20480'];

        return [
            // At least one of them must be sent.
            'profile_image' => ['required_without_all:cover_image,card_image', ...$picture],
            'cover_image' => ['required_without_all:profile_image,card_image', ...$picture],
            // The card picture on Home: at most 5 MB (the browser already makes it smaller).
            'card_image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }
}
