<?php

namespace App\Http\Requests\Lookup;

use App\Http\Requests\ApiFormRequest;
use Illuminate\Validation\Rule;

// POST /admin/job-categories and PATCH /admin/job-categories/{category} : the name of a job field.
class SaveJobCategoryRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('job_categories', 'name')->ignore($this->route('category')),
            ],
            // Phase 28: the English name (empty = the Arabic name is shown in English too).
            'name_en' => ['nullable', 'string', 'max:150'],
        ];
    }
}
