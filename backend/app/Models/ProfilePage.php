<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// Phase 27: a page of a profile (its blocks go down as far as the owner wants).
class ProfilePage extends Model
{
    public const MAX_VERIFIED = 30; // pages of a verified profile
    public const MAX_NORMAL = 10; // pages of a profile without the Trust Mark
    public const MAX_BLOCKS = 200;
    public const MAX_FOLDERS = 30;
    public const BACKDROP_MAX_KB = 5120; // a cover or a background: 5 MB
    public const BG_KINDS = ['none', 'image', 'media', 'color', 'gradient'];

    protected $fillable = ['title', 'has_file_box', 'bg_kind', 'bg_style', 'theme', 'cover_layers'];

    // The design of the page (PATCH /me/pages/{page} theme).
    public const THEME_WIDTHS = ['narrow', 'normal', 'wide', 'full'];
    public const THEME_GAPS = ['compact', 'normal', 'airy'];
    public const THEME_HEADERS = ['classic', 'centered', 'hero', 'minimal'];
    public const THEME_CARDS = ['flat', 'outline', 'raised'];

    protected function casts(): array
    {
        return ['has_file_box' => 'boolean', 'bg_style' => 'array', 'theme' => 'array', 'cover_layers' => 'array'];
    }

    public static function limitFor(Profile $profile): int
    {
        return $profile->is_verified ? self::MAX_VERIFIED : self::MAX_NORMAL;
    }

    // Pages of my own profiles: another account's page gives 404.
    // The event this page belongs to (null = an ordinary page of the profile).
    public function event(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function scopeOwnedBy(Builder $query, User $user): void
    {
        $query->whereHas('profile', fn(Builder $profile) => $profile->where('user_id', $user->id));
    }

    // Pages a visitor can open: the owner account is not banned.
    public function scopeVisible(Builder $query): void
    {
        $query->whereHas('profile.user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED));
    }

    // An event page opens only while its event is accepted by an admin.
    public function scopeOpenEvent(Builder $query): void
    {
        $query->where(fn(Builder $page) => $page->whereNull('event_id')
            ->orWhereHas('event', fn(Builder $event) => $event->where('status', \App\Enums\EventStatus::Accepted)));
    }

    // Everything the page shows, in a few queries.
    public function loadContent(): self
    {
        return $this->load([
            'blocks' => fn($query) => $query->orderBy('position'),
            'blocks.items' => fn($query) => $query->orderBy('position'),
            'folders' => fn($query) => $query->orderBy('id'),
            'folders.files' => fn($query) => $query->orderBy('id'),
        ]);
    }

    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    public function blocks(): HasMany
    {
        return $this->hasMany(PageBlock::class, 'page_id');
    }

    public function folders(): HasMany
    {
        return $this->hasMany(PageFolder::class, 'page_id');
    }
}
