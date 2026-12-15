<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// One picture of the work inside an endorsement request.
class EndorsementRequestImage extends Model
{
    protected $fillable = ['endorsement_request_id', 'image_path'];

    public function request(): BelongsTo
    {
        return $this->belongsTo(EndorsementRequest::class, 'endorsement_request_id');
    }
}
