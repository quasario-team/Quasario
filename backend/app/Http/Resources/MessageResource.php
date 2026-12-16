<?php

namespace App\Http\Resources;

use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One message as MY active profile sees it. The controller gives my profile id with ->forProfile($id).
class MessageResource extends JsonResource
{
    private int $myProfileId = 0;

    public function forProfile(int $profileId): static
    {
        $this->myProfileId = $profileId;

        return $this;
    }

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            // The file is NOT public: React downloads it from this address with the token.
            'attachment' => $this->attachment_path === null ? null : [
                'type' => Message::attachmentType($this->attachment_path),
                'name' => 'message-' . $this->id . '.' . strtolower(pathinfo($this->attachment_path, PATHINFO_EXTENSION)),
                'url' => "/me/messages/{$this->id}/attachment",
            ],
            'from_me' => (int) $this->sender_profile_id === $this->myProfileId,
            // For MY messages: when the other profile opened them (null = not yet).
            'read_at' => $this->read_at,
            'created_at' => $this->created_at,
        ];
    }
}
