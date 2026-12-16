<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One picture of an event, with a few words (optional).
class EventPost extends Model
{
    protected $fillable = ['image_path', 'text', 'extra_images'];

    // The other pictures of the post (paths), after image_path.
    protected $casts = ['extra_images' => 'array'];

    // All the pictures of the post: the first one, then the others.
    public function imagePaths(): array
    {
        return [$this->image_path, ...($this->extra_images ?? [])];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
