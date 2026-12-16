<?php

namespace App\Models;

use App\Enums\EventStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// An event or an offer of a verified profile (phase 7).
class Event extends Model
{
    // The longest name.
    public const NAME_MAX = 150;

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

    // The page that holds the design of the event (made with the page builder).
    public function page(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(ProfilePage::class);
    }
}
