<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One favourite: "profile_id" saved "saved_profile_id".
class SavedProfile extends Model
{
    protected $fillable = ['saved_profile_id'];

    // The profile that saved.
    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    // The profile that was saved.
    public function savedProfile(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'saved_profile_id');
    }
}
