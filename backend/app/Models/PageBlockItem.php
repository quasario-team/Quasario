<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Phase 27: one picture of a pictures block (a product, a service or just a photo).
class PageBlockItem extends Model
{
    protected $fillable = ['image_path', 'title', 'text', 'price', 'col_span', 'row_span', 'col_start', 'row_start', 'position'];

    public function block(): BelongsTo
    {
        return $this->belongsTo(PageBlock::class, 'block_id');
    }
}
