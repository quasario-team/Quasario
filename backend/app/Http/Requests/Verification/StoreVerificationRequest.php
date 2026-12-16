<?php

namespace App\Http\Requests\Verification;

use App\Http\Requests\ApiFormRequest;
use App\Models\VerificationRequest;

// POST /me/verification : one photo of my ID card (from the device or the camera).
class StoreVerificationRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // No photo = requiredField; not JPG/PNG or bigger than 20 MB = invalidField.
            'id_image' => ['required', 'image', 'mimes:jpg,jpeg,png', 'max:' . VerificationRequest::MAX_IMAGE_KB],
        ];
    }
}
