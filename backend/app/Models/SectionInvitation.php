<?php

namespace App\Models;

use App\Enums\InvitationStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// "Come and join my section", sent to one profile (used in R4).
class SectionInvitation extends Model
{
    protected $fillable = ['section_id', 'invitee_profile_id', 'status', 'responded_at'];

    protected function casts(): array
    {
        return [
            'status' => InvitationStatus::class,
            'responded_at' => 'datetime',
        ];
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function invitee(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'invitee_profile_id');
    }
}
