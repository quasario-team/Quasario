<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JobCategory extends Model
{
    public $timestamps = false;

    // default_image is set by CategoryImageService only (not fillable).
    protected $fillable = ['name', 'name_en'];

    public function jobTitles(): HasMany
    {
        return $this->hasMany(JobTitle::class);
    }

    // Phase 17: the address of the default card picture, or null.
    public function defaultImageUrl(): ?string
    {
        return $this->default_image ? '/storage/' . $this->default_image : null;
    }
}
