<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One conversation as MY active profile sees it: the other profile, the last message, how many I did not read.
// The controller gives my profile id with ->forProfile($id).
class ConversationResource extends JsonResource
{
    private int $myProfileId = 0;

    public function forProfile(int $profileId): static
    {
        $this->myProfileId = $profileId;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $last = $this->relationLoaded('lastMessage') ? $this->lastMessage : null;

        return [
            'id' => $this->id,
            'other' => new ProfileCardResource($this->otherProfile($this->myProfileId)),
            'last_message' => $last ? [
                'body' => $last->body,
                'has_attachment' => $last->attachment_path !== null,
                'from_me' => (int) $last->sender_profile_id === $this->myProfileId,
                'created_at' => $last->created_at,
            ] : null,
            // Only in the list (withCount). The page of one conversation does not need it.
            'unread_count' => $this->whenHas('unread_count'),
            'last_message_at' => $this->last_message_at,
            // Pinned by MY profile (only the list and the page of one conversation load it).
            'is_pinned' => $this->getAttribute('pinned_at') !== null,
        ];
    }
}
