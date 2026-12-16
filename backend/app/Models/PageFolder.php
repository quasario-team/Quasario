<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// Phase 27: a folder in the file box of a page.
class PageFolder extends Model
{
    public const MAX_FILES = 100;

    protected $fillable = ['name'];

    public function page(): BelongsTo
    {
        return $this->belongsTo(ProfilePage::class, 'page_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(PageFile::class, 'folder_id');
    }
}
