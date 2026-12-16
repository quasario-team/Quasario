<?php

namespace App\Models;

use App\Enums\ReportStatus;
use App\Enums\ReportTarget;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// A report of an account about a page, an event or a post (phase 9).
class Report extends Model
{
    public const REASON_MIN = 5;
    public const REASON_MAX = 500;

    // Only the reason comes from the form; the controller sets everything else.
    protected $fillable = ['reason'];

    protected function casts(): array
    {
        return [
            'target_type' => ReportTarget::class,
            'status' => ReportStatus::class,
            'handled_at' => 'datetime',
        ];
    }

    // The account that sent the report.
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    // Only ONE of the next three is filled (see target_type).
    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    // The admin who answered (null while it waits).
    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}
