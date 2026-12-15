<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// The stars and the comment the endorser wrote (used in R2).
class Endorsement extends Model
{
    protected $fillable = ['endorsement_request_id', 'comment', 'rating'];

    protected function casts(): array
    {
        return ['rating' => 'integer'];
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(EndorsementRequest::class, 'endorsement_request_id');
    }
}
