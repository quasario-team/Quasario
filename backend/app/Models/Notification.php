<?php

namespace App\Models;

use App\Enums\NotificationType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One notification (our own table "notifications", see the ERD).
class Notification extends Model
{
    protected $fillable = ['user_id', 'profile_id', 'type', 'data', 'is_read'];

    protected function casts(): array
    {
        return [
            'type' => NotificationType::class, // the text in the database becomes the enum
            'data' => 'array',                 // the JSON in the database becomes a PHP array
            'is_read' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }
}
