<?php

namespace App\Models;

use App\Enums\EventStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// An event or an offer of a verified profile (phase 7).
class Event extends Model
{
    // The longest name, and the longest text of a post.
    public const NAME_MAX = 150;
    public const TEXT_MAX = 1000;

    // status and city_id are NOT fillable: only the controller sets them.
    protected $fillable = ['name', 'description', 'start_date', 'end_date', 'latitude', 'longitude'];

    protected function casts(): array
    {
        return [
            'status' => EventStatus::class,
            'start_date' => 'date',
            'end_date' => 'date',
            // The database keeps decimals as text ("33.5138000"); we want real numbers.
            'latitude' => 'float',
            'longitude' => 'float',
        ];
    }

    // The profile that owns the event.
    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    // The pictures of the event, the oldest first (the first one is the cover).
    public function posts(): HasMany
    {
        return $this->hasMany(EventPost::class)->orderBy('id');
    }
}
