<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class City extends Model
{
    // ERD: lookup table without created_at / updated_at.
    public $timestamps = false;

    protected $fillable = ['name', 'name_en'];

    // The areas (neighbourhoods) of this city.
    public function areas(): HasMany
    {
        return $this->hasMany(Area::class);
    }

    public function profiles(): HasMany
    {
        return $this->hasMany(Profile::class);
    }

    // Phase 10: the events of this city (a city with events cannot be deleted).
    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }
}
