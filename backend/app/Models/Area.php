<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// An area (neighbourhood) inside a city.
class Area extends Model
{
    // A lookup table without created_at / updated_at.
    public $timestamps = false;

    protected $fillable = ['name', 'name_en'];

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function profiles(): HasMany
    {
        return $this->hasMany(Profile::class);
    }
}
