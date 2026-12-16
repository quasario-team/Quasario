<?php

namespace App\Http\Requests\Report;

use App\Enums\ReportTarget;
use App\Http\Requests\ApiFormRequest;
use App\Models\Report;
use Illuminate\Validation\Rule;

// POST /api/v1/reports : what is reported, and why.
class StoreReportRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // profile | event | post
            'target_type' => ['required', Rule::enum(ReportTarget::class)],
            // The id of that profile / event / post.
            'target_id' => ['required', 'integer', 'min:1'],
            'reason' => ['required', 'string', 'min:' . Report::REASON_MIN, 'max:' . Report::REASON_MAX],
        ];
    }
}
