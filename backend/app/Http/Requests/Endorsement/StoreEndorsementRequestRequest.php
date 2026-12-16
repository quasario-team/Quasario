<?php

namespace App\Http\Requests\Endorsement;

use App\Http\Requests\ApiFormRequest;
use App\Models\EndorsementRequest;

// POST /me/endorsement-requests : who should endorse me + my message to him
// + 1 to 20 pictures of my work (uploaded from the device, NOT chosen from the gallery).
class StoreEndorsementRequestRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // Only the number here; the controller checks that the profile exists and is not banned.
            'endorser_id' => ['required', 'integer'],
            // A few words to the endorser: why I ask him to rate my work.
            'message' => ['required', 'string', 'max:' . EndorsementRequest::MESSAGE_MAX],
            // No pictures = requiredField; more than 20 = invalidField.
            'images' => ['required', 'array', 'max:' . EndorsementRequest::MAX_IMAGES],
            // Each picture: the same rule as the gallery (20 MB).
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:20480'],
        ];
    }

    // "  Please rate my work  " -> "Please rate my work"; only spaces = empty = requiredField.
    protected function prepareForValidation(): void
    {
        if (is_string($this->message)) {
            $this->merge(['message' => trim($this->message) === '' ? null : trim($this->message)]);
        }
    }
}
