<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One picture of an event, with a few words (optional).
class EventPost extends Model
{
    protected $fillable = ['image_path', 'text'];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
