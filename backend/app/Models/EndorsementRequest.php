<?php

namespace App\Models;

use App\Enums\EndorsementStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

// "Please endorse my work": from the requester profile to the endorser profile.
class EndorsementRequest extends Model
{
    // How many pictures of the work one request can have (Nazeer, 2026-11-22: 20).
    public const MAX_IMAGES = 20;

    // The longest message the requester can write.
    public const MESSAGE_MAX = 1000;

    protected $fillable = ['requester_profile_id', 'endorser_profile_id', 'status', 'message', 'responded_at'];

    protected function casts(): array
    {
        return [
            'status' => EndorsementStatus::class,
            'responded_at' => 'datetime',
        ];
    }

    // The profile that wants the endorsement.
    public function requester(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'requester_profile_id');
    }

    // The profile that is asked to write it.
    public function endorser(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'endorser_profile_id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(EndorsementRequestImage::class);
    }

    // The endorsement made when the request was accepted (none before that).
    public function endorsement(): HasOne
    {
        return $this->hasOne(Endorsement::class);
    }
}
