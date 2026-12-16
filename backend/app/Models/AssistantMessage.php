<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One question of a profile to the assistant, with the answer it got.
class AssistantMessage extends Model
{
    // How many messages the page shows (the newest ones).
    public const HISTORY_MAX = 50;

    protected $fillable = ['question', 'reply', 'job_titles', 'providers'];

    protected $casts = [
        'job_titles' => 'array',
        'providers' => 'array',
    ];

    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }
}
