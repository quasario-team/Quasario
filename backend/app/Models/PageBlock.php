<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

// Phase 27: one part of a page: a text, a group of pictures, a full-width video or a sound file.
class PageBlock extends Model
{
    public const TYPES = ['text', 'images', 'video', 'audio', 'prices', 'button', 'divider', 'faq', 'stats', 'canvas'];
    // 'canvas' = the free block (like Canva): pictures and words placed anywhere on it.
    public const CANVAS_RATIOS = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];
    public const CANVAS_ANIMS = ['none', 'fade', 'rise', 'zoom', 'slide'];
    public const MAX_LAYERS = 60;
    // The builder elements (2026-12-07): a link button, a divider line, questions and answers, numbers.
    public const BUTTON_LAYOUTS = ['primary', 'outline', 'link'];
    public const DIVIDER_LAYOUTS = ['line', 'dots', 'wave', 'space'];
    public const FAQ_LAYOUTS = ['list', 'cards'];
    public const STATS_LAYOUTS = ['row', 'cards'];
    // The blocks that keep their words in data.rows.
    public const ROW_TYPES = ['prices', 'faq', 'stats'];
    public const PRICE_LAYOUTS = ['list', 'table', 'plans'];
    public const MAX_PRICE_ROWS = 40;
    public const TEXT_LAYOUTS = ['normal', 'heading', 'quote'];
    public const IMAGE_LAYOUTS = ['single', 'gallery', 'products', 'services', 'carousel', 'cards', 'mirror', 'flip', 'accordion', 'flex', 'grid', 'layoutgrid', 'circular', 'superflow'];
    public const ANIMATIONS = ['none', 'fade', 'slide', 'zoom', 'float'];
    public const MAX_ITEMS = 30; // pictures in one block
    public const VIDEO_MAX_KB = 20480; // 20 MB, like the other uploads
    public const AUDIO_MAX_KB = 20480;
    public const STYLE_VARIANTS = ['linear', 'flow', 'conic'];
    public const STYLE_FONTS = ['app', 'arabic', 'serif', 'mono', 'rounded', 'display', 'hand',
        'playfair-display', 'lora', 'merriweather', 'montserrat', 'oswald', 'dancing-script', 'caveat', 'jetbrains-mono', 'poppins', 'bebas-neue', 'pacifico', 'lobster', 'righteous', 'anton', 'abril-fatface', 'noto-naskh-arabic', 'noto-kufi-arabic', 'reem-kufi', 'changa', 'el-messiri', 'lemonada', 'mada', 'markazi-text', 'baloo-bhaijaan-2', 'tajawal', 'almarai', 'amiri', 'aref-ruqaa', 'rakkas', 'scheherazade-new', 'lateef', 'harmattan'];
    public const STYLE_ALIGNS = ['start', 'center', 'end'];
    public const STYLE_REVEALS = ['none', 'words', 'chars'];
    public const AUDIO_TYPES = 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/mp4,audio/x-m4a,audio/aac,audio/webm';

    protected $fillable = ['type', 'position', 'layout', 'animation', 'body', 'video_url', 'video_path', 'audio_path', 'style', 'data', 'look', 'bg_path'];

    // The look of a section of the page (PATCH .../blocks/{block} look).
    public const LOOK_WIDTHS = ['narrow', 'normal', 'wide', 'full'];
    public const LOOK_BACKGROUNDS = ['none', 'surface', 'accent', 'custom', 'gradient', 'image'];
    public const LOOK_PADDINGS = ['none', 's', 'm', 'l'];

    protected $casts = ['style' => 'array', 'data' => 'array', 'look' => 'array'];

    public function page(): BelongsTo
    {
        return $this->belongsTo(ProfilePage::class, 'page_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PageBlockItem::class, 'block_id');
    }

    // The layouts a block of this type can have.
    public static function layoutsFor(string $type): array
    {
        return match ($type) {
            'images' => self::IMAGE_LAYOUTS,
            'prices' => self::PRICE_LAYOUTS,
            'button' => self::BUTTON_LAYOUTS,
            'divider' => self::DIVIDER_LAYOUTS,
            'faq' => self::FAQ_LAYOUTS,
            'stats' => self::STATS_LAYOUTS,
            'canvas' => ['free'],
            default => self::TEXT_LAYOUTS,
        };
    }

    public static function allLayouts(): array
    {
        return array_values(array_unique(array_merge(
            self::IMAGE_LAYOUTS, self::TEXT_LAYOUTS, self::PRICE_LAYOUTS,
            self::BUTTON_LAYOUTS, self::DIVIDER_LAYOUTS, self::FAQ_LAYOUTS, self::STATS_LAYOUTS, ['free'],
        )));
    }
}
