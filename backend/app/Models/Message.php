<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One message of a conversation: a text, a file, or both (phase 11).
class Message extends Model
{
    public const BODY_MAX = 2000;
    public const FILE_MAX_KB = 20480; // 20 MB

    // The files a message can carry (checked by the file name, so Office files always pass).
    public const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
    public const FILE_EXTENSIONS = [
        'jpg', 'jpeg', 'png', 'webp', 'pdf', 'txt',
        'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'zip', 'rar',
    ];

    // image / pdf / file : how React shows the attachment.
    public static function attachmentType(string $path): string
    {
        $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));

        return match (true) {
            in_array($extension, self::IMAGE_EXTENSIONS, true) => 'image',
            $extension === 'pdf' => 'pdf',
            default => 'file',
        };
    }

    // Only the text comes from the form; the controller sets the rest.
    protected $fillable = ['body'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'sender_profile_id');
    }
}
