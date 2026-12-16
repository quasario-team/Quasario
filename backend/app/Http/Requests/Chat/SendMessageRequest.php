<?php

namespace App\Http\Requests\Chat;

use App\Http\Requests\ApiFormRequest;
use App\Models\Message;

// POST /api/v1/me/conversations/{id}/messages (multipart): a text, a file, or both.
// An empty text arrives as null (Laravel trims it), so "   " alone is refused too.
class SendMessageRequest extends ApiFormRequest
{
    public function rules(): array
    {
        return [
            // At least one of the two (requiredField on body when both are missing).
            'body' => ['required_without:attachment', 'nullable', 'string', 'max:' . Message::BODY_MAX],
            // A picture, a PDF or an Office / text / zip file, at most 20 MB. Anything else = invalidField.
            'attachment' => [
                'nullable', 'file',
                'extensions:' . implode(',', Message::FILE_EXTENSIONS),
                'max:' . Message::FILE_MAX_KB,
            ],
        ];
    }
}
