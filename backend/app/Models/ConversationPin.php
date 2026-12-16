<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// A conversation pinned by one profile (max ConversationPin::LIMIT per profile).
class ConversationPin extends Model
{
    public const LIMIT = 5;

    protected $fillable = ['profile_id', 'conversation_id'];

    public function profile(): BelongsTo
    {
        return $this->belongsTo(Profile::class);
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }
}
