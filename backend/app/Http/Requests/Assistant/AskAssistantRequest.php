<?php

namespace App\Http\Requests\Assistant;

use App\Http\Requests\ApiFormRequest;

// POST /assistant {problem, latitude?, longitude?}
class AskAssistantRequest extends ApiFormRequest
{
    public const PROBLEM_MAX = 1000;

    public function rules(): array
    {
        return [
            'problem' => ['required', 'string', 'max:' . self::PROBLEM_MAX],
            'latitude' => ['nullable', 'required_with:longitude', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'required_with:latitude', 'numeric', 'between:-180,180'],
        ];
    }
}
