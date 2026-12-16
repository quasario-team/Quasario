<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

// Phase 27: a file (PDF, Word, Excel ...) in a folder. It is kept on the private disk
// and always downloaded (never opened inside the site).
class PageFile extends Model
{
    public const EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv'];
    public const MAX_KB = 20480; // 20 MB

    protected $fillable = ['name', 'path', 'size'];

    public function folder(): BelongsTo
    {
        return $this->belongsTo(PageFolder::class, 'folder_id');
    }
}
