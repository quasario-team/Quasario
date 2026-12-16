<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Chat\OpenConversationRequest;
use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use App\Models\ConversationPin;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

// Phase 11: the conversations of my ACTIVE profile (each profile has its own chats).
class ConversationController extends Controller
{
    public const PER_PAGE = 20;

    // The other profile as a small card needs these.
    private const CARD = ['jobTitle.jobCategory', 'city'];

    // GET /api/v1/me/conversations : the pinned conversations first, then the newest first.
    // Only conversations with at least one message, and not with a banned account.
    public function index(Request $request): JsonResponse
    {
        $me = $this->activeProfile($request)->id;

        $page = Conversation::query()
            ->ofProfile($me)
            ->withVisibleOther($me)
            ->whereNotNull('last_message_at')
            ->withPinOf($me)
            ->with(['lastMessage', ...$this->both(self::CARD)])
            // unread_count = the messages of the OTHER profile that I did not open yet.
            ->withCount(['messages as unread_count' => fn(Builder $message) => $message
                ->whereNull('read_at')
                ->where('sender_profile_id', '!=', $me)])
            // Pinned first (1 pin row = 1, none = 0), then each group by the newest message.
            ->orderByDesc(ConversationPin::query()
                ->selectRaw('count(*)')
                ->whereColumn('conversation_pins.conversation_id', 'conversations.id')
                ->where('conversation_pins.profile_id', $me))
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE);

        return response()->json([
            'data' => $page->getCollection()
                ->map(fn(Conversation $c) => (new ConversationResource($c))->forProfile($me)->resolve($request)),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'pinned_count' => ConversationPinController::countFor($me),
                'pin_limit' => ConversationPin::LIMIT,
            ],
        ]);
    }

    // POST /api/v1/me/conversations { profile_id } : open the conversation with that profile.
    // If it already exists, the same one comes back (200); a new one = 201.
    public function store(OpenConversationRequest $request): JsonResponse
    {
        $me = $this->activeProfile($request);
        $other = Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->findOrFail((int) $request->validated('profile_id'));

        // My own profiles (any of them, the same account): no chat with myself.
        if ((int) $other->user_id === (int) $request->user()->id) {
            throw new DomainError('cannotMessageOwnProfile', 409, 'You cannot send messages to your own profile.');
        }

        // The smaller id first, so the pair is always written the same way.
        // createOrFirst: if two clicks come at the same time, the UNIQUE index stops the second
        // and Laravel returns the row of the first.
        $conversation = Conversation::createOrFirst([
            'profile_one_id' => min($me->id, $other->id),
            'profile_two_id' => max($me->id, $other->id),
        ]);
        $conversation->load($this->both(self::CARD));

        return response()->json([
            'data' => (new ConversationResource($conversation))->forProfile($me->id)->resolve($request),
        ], $conversation->wasRecentlyCreated ? 201 : 200);
    }

    // GET /api/v1/me/conversations/{conversation} : the top of the chat page (who I talk to).
    public function show(Request $request, int $conversation): JsonResponse
    {
        $me = $this->activeProfile($request)->id;

        $row = Conversation::query()
            ->ofProfile($me)
            ->withVisibleOther($me)
            ->withPinOf($me)
            ->with($this->both(self::CARD))
            ->findOrFail($conversation);

        return response()->json([
            'data' => (new ConversationResource($row))->forProfile($me)->resolve($request),
        ]);
    }

    // ['city'] -> ['profileOne.city', 'profileTwo.city'] (load the same things for both profiles).
    private function both(array $relations): array
    {
        $result = [];
        foreach ($relations as $relation) {
            $result[] = "profileOne.{$relation}";
            $result[] = "profileTwo.{$relation}";
        }

        return $result;
    }

    // The active profile of the signed-in account.
    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }
}
