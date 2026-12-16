<?php

namespace App\Http\Requests\Lookup;

use App\Http\Requests\ApiFormRequest;
use App\Models\JobTitle;
use Illuminate\Validation\Rule;

// POST /admin/job-categories/{category}/job-titles and PATCH /admin/job-titles/{title}.
// The same title may exist in two job fields, but only once in the same field.
class SaveJobTitleRequest extends ApiFormRequest
{
    public function rules(): array
    {
        $titleId = $this->route('title'); // null when we add a new title
        // New title: the field is in the address. Rename: the field of that title.
        $categoryId = $this->route('category') ?? JobTitle::whereKey($titleId)->value('job_category_id');

        return [
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('job_titles', 'name')->where('job_category_id', $categoryId)->ignore($titleId),
            ],
            // Phase 28: the English name (empty = the Arabic name is shown in English too).
            'name_en' => ['nullable', 'string', 'max:100'],
        ];
    }
}
