<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Chat\SendMessageRequest;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Profile;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

// Phase 11: the messages of ONE conversation of my ACTIVE profile.
class MessageController extends Controller
{
    // How many messages come at once (the newest ones, or the older ones).
    public const PAGE = 30;

    // The page asks every 5 seconds "anything after the last one?": at most this many come back.
    public const NEW_MAX = 100;

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/me/conversations/{id}/messages
    //   (nothing)      -> the 30 newest messages
    //   ?before=120    -> the 30 messages before message 120 (the "Older messages" button)
    //   ?after=150     -> the messages after message 150 (the check every 5 seconds)
    // Always oldest first (top -> bottom, like a chat). Opening = my unread messages become read.
    public function index(Request $request, int $conversation): JsonResponse
    {
        $me = $this->activeProfile($request)->id;
        $chat = $this->myConversation($me, $conversation);
        $after = (int) $request->query('after', 0);
        $before = (int) $request->query('before', 0);

        if ($after > 0) {
            $messages = $chat->messages()->where('id', '>', $after)
                ->orderBy('id')->limit(self::NEW_MAX)->get();
        } else {
            // Take the newest 30 (before the given id), then turn them around: oldest first.
            $messages = $chat->messages()
                ->when($before > 0, fn($query) => $query->where('id', '<', $before))
                ->orderByDesc('id')->limit(self::PAGE)->get()
                ->reverse()->values();
        }

        // "Is there anything older than the first one shown?" (shows the "Older messages" button).
        $hasOlder = $after === 0 && $messages->isNotEmpty()
            && $chat->messages()->where('id', '<', $messages->first()->id)->exists();

        // I opened the conversation: the messages of the OTHER profile are read now.
        $chat->messages()
            ->where('sender_profile_id', '!=', $me)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json([
            'data' => $messages->map(fn(Message $m) => (new MessageResource($m))->forProfile($me)->resolve($request)),
            'has_older' => $hasOlder,
        ]);
    }

    // POST /api/v1/me/conversations/{id}/messages  (multipart: body, attachment)
    public function store(SendMessageRequest $request, int $conversation): JsonResponse
    {
        $me = $this->activeProfile($request);
        $chat = $this->myConversation($me->id, $conversation);

        // The file first (private disk: storage/app/private/chat/{conversation id}/...).
        // A random name + the checked extension of the chosen file (a .docx stays .docx).
        $path = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $name = Str::random(40) . '.' . strtolower($file->getClientOriginalExtension());
            $path = $file->storeAs(Conversation::filesFolder($chat->id), $name, 'local');
        }

        try {
            $message = DB::transaction(function () use ($request, $me, $chat, $path) {
                // Lock the conversation: two messages at the same time are saved one after the other.
                Conversation::whereKey($chat->id)->lockForUpdate()->first();

                // Notify only when the other profile has NO unread message from me yet
                // (10 messages in a row = 1 notification, not 10).
                $otherHadUnread = $chat->messages()
                    ->where('sender_profile_id', $me->id)
                    ->whereNull('read_at')
                    ->exists();

                $message = new Message(['body' => $request->validated('body')]);
                $message->conversation_id = $chat->id;
                $message->sender_profile_id = $me->id;
                $message->attachment_path = $path;
                $message->save();

                $chat->forceFill(['last_message_at' => $message->created_at])->save();

                if (! $otherHadUnread) {
                    $this->notifications->send($chat->otherProfile($me->id), NotificationType::NewMessage, [
                        'actor_name' => $me->display_name,
                        'actor_profile_id' => $me->id,
                        'conversation_id' => $chat->id,
                    ]);
                }

                return $message;
            });
        } catch (Throwable $error) {
            // The database said no: do not leave the file alone on the disk.
            if ($path !== null) {
                Storage::disk('local')->delete($path);
            }
            throw $error;
        }

        return response()->json([
            'data' => (new MessageResource($message))->forProfile($me->id)->resolve($request),
        ], 201);
    }

    // GET /api/v1/me/messages/{id}/attachment : the file itself, only for the two profiles of the conversation.
    public function attachment(Request $request, int $message): StreamedResponse
    {
        $me = $this->activeProfile($request)->id;

        $row = Message::query()
            ->whereNotNull('attachment_path')
            ->whereHas('conversation', fn($chat) => $chat->ofProfile($me)->withVisibleOther($me))
            ->findOrFail($message);

        if (! Storage::disk('local')->exists($row->attachment_path)) {
            throw new DomainError('notFound', 404, 'The file is missing.');
        }

        // A nice name for "Save as": message-15.pdf / message-15.png
        $name = 'message-' . $row->id . '.' . pathinfo($row->attachment_path, PATHINFO_EXTENSION);

        return Storage::disk('local')->download($row->attachment_path, $name, [
            'Cache-Control' => 'no-store, private',
        ]);
    }

    // My conversation (I am one of the two, the other is not banned), or 404.
    private function myConversation(int $me, int $conversation): Conversation
    {
        return Conversation::query()
            ->ofProfile($me)
            ->withVisibleOther($me)
            ->with(['profileOne', 'profileTwo'])
            ->findOrFail($conversation);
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
