<?php

namespace App\Http\Requests\Endorsement;

use App\Http\Requests\ApiFormRequest;

// POST /me/endorsement-requests/{id}/accept : the stars and the comment of the endorser.
class AcceptEndorsementRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'between:1,5'], // 1 to 5 stars
            'comment' => ['required', 'string', 'max:1000'],
        ];
    }

    // "  Great work  " -> "Great work"; only spaces = empty = requiredField.
    protected function prepareForValidation(): void
    {
        if (is_string($this->comment)) {
            $this->merge(['comment' => trim($this->comment) === '' ? null : trim($this->comment)]);
        }
    }
}
