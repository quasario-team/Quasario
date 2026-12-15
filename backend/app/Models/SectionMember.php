<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One member of a section: a profile that accepted the invitation.
class SectionMember extends Model
{
    protected $fillable = ['section_id', 'member_profile_id'];

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function memberProfile(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'member_profile_id');
    }
}
