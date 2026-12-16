<?php

namespace App\Http\Requests\Page;

use App\Http\Requests\ApiFormRequest;
use App\Models\PageFile;

// POST /me/pages/{page}/folders/{folder}/files : PDF, Word, Excel, PowerPoint, text or CSV.
class StorePageFileRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'extensions:' . implode(',', PageFile::EXTENSIONS), 'max:' . PageFile::MAX_KB],
        ];
    }
}
