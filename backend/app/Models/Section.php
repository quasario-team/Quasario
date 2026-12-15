<?php

namespace App\Models;

use App\Enums\InvitationStatus;
use App\Enums\SectionType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

// A section of a profile page: "Our team" or "Contacts" (phase 4, features 26-29).
class Section extends Model
{
    // At most 10 sections on one profile (keeps the page short).
    public const MAX_PER_PROFILE = 10;

    // At most 50 people in one section: members + invitations still waiting.
    public const MAX_MEMBERS = 50;

    // profile_id is NOT fillable: the controller creates the section through $profile->sections().
    protected $fillable = ['name', 'type', 'phone', 'email'];

    protected function casts(): array
    {
        return [
            'type' => SectionType::class, // "team" in the database becomes SectionType::Team
        ];
    }

    // The profile that owns the section.
    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    // The member rows (one row = one member).
    public function members(): HasMany
    {
        return $this->hasMany(SectionMember::class);
    }

    // The member PROFILES themselves, through the section_members table.
    public function memberProfiles(): BelongsToMany
    {
        return $this->belongsToMany(Profile::class, 'section_members', 'section_id', 'member_profile_id')
            ->withTimestamps();
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(SectionInvitation::class);
    }

    // Phase 4, R4: only the invitations that still wait for an answer.
    public function pendingInvitations(): HasMany
    {
        return $this->hasMany(SectionInvitation::class)->where('status', InvitationStatus::Pending);
    }
}
