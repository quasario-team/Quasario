<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\ConversationPin;
use App\Models\Profile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

// Pinned conversations of my ACTIVE profile: at most ConversationPin::LIMIT (5).
// The AI assistant is always first in the front and is NOT a pin.
class ConversationPinController extends Controller
{
    // PUT /api/v1/me/conversations/{conversation}/pin : pin it (already pinned = nothing changes).
    public function store(Request $request, int $conversation): JsonResponse
    {
        $me = $this->activeProfile($request)->id;
        $row = $this->myConversation($me, $conversation);

        DB::transaction(function () use ($me, $row) {
            // Lock my profile row: two pins at the same time cannot pass the limit together.
            Profile::query()->whereKey($me)->lockForUpdate()->first();

            $already = ConversationPin::query()
                ->where('profile_id', $me)
                ->where('conversation_id', $row->id)
                ->exists();
            if ($already) {
                return;
            }

            if (self::countFor($me) >= ConversationPin::LIMIT) {
                throw new DomainError('pinLimitReached', 422, 'You can pin up to 5 conversations.');
            }

            ConversationPin::create(['profile_id' => $me, 'conversation_id' => $row->id]);
        });

        return $this->answer($me, $row->id, true);
    }

    // DELETE /api/v1/me/conversations/{conversation}/pin : unpin it (not pinned = nothing changes).
    public function destroy(Request $request, int $conversation): JsonResponse
    {
        $me = $this->activeProfile($request)->id;
        $row = $this->myConversation($me, $conversation);

        ConversationPin::query()
            ->where('profile_id', $me)
            ->where('conversation_id', $row->id)
            ->delete();

        return $this->answer($me, $row->id, false);
    }

    // How many conversations this profile pinned (only those still shown in its list).
    public static function countFor(int $profileId): int
    {
        return ConversationPin::query()
            ->where('profile_id', $profileId)
            ->whereHas('conversation', fn($c) => $c
                ->withVisibleOther($profileId)
                ->whereNotNull('last_message_at'))
            ->count();
    }

    // One of MY conversations that shows in my list (has messages, the other is not banned).
    private function myConversation(int $me, int $conversation): Conversation
    {
        return Conversation::query()
            ->ofProfile($me)
            ->withVisibleOther($me)
            ->whereNotNull('last_message_at')
            ->findOrFail($conversation);
    }

    private function answer(int $me, int $conversationId, bool $pinned): JsonResponse
    {
        return response()->json([
            'data' => [
                'conversation_id' => $conversationId,
                'is_pinned' => $pinned,
                'pinned_count' => self::countFor($me),
                'pin_limit' => ConversationPin::LIMIT,
            ],
        ]);
    }

    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }
}
