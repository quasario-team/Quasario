<?php

namespace App\Http\Requests\Section;

use App\Enums\SectionType;
use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

// POST and PATCH /me/profiles/{profile}/sections : the form of a section.
// The editor always sends the whole form, so the same rules work for adding and editing.
// The kind (type) is not in the form any more (Syrien, 2026-11-22): it is optional,
// and a new section without it is saved as "team" by the controller.
class SaveSectionRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100'],
            'type' => ['sometimes', Rule::enum(SectionType::class)], // optional: team | contacts
            'phone' => ['nullable', 'string', 'regex:/^\+?[0-9]{7,15}$/'], // same rule as the account phone
            'email' => ['nullable', 'string', 'email', 'max:255'],
        ];
    }

    // "  My team  " -> "My team"; an empty phone or email becomes null.
    protected function prepareForValidation(): void
    {
        $clean = fn($value) => is_string($value) ? (trim($value) === '' ? null : trim($value)) : $value;

        $this->merge([
            'name' => $clean($this->name),
            'phone' => $clean($this->phone),
            'email' => $clean($this->email),
        ]);
    }
}
