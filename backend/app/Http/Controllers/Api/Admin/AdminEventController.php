<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\EventStatus;
use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Controller;
use App\Http\Requests\Event\SearchEventsRequest;
use App\Http\Resources\EventCardResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\PageResource;
use App\Models\Event;
use App\Support\EventPage;
use App\Services\NotificationService;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 7, feature 39: an ADMIN checks the events before visitors see them,
// and can delete a published one. Every answer sends a notification to the owner profile.
class AdminEventController extends Controller
{
    private const WITH = ['city', 'profile', 'page'];

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/admin/events?status=pending|accepted|rejected&name=
    // pending (default) = the oldest first (a queue); the others = the newest first.
    public function index(SearchEventsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $status = EventStatus::tryFrom($filters['status'] ?? '') ?? EventStatus::Pending;

        $query = Event::where('status', $status)->with(self::WITH);
        if (! empty($filters['name'])) {
            $query->where('name', 'like', '%' . EventController::escapeLike(trim($filters['name'])) . '%');
        }

        return EventCardResource::collection(
            $query->orderBy('id', $status === EventStatus::Pending ? 'asc' : 'desc')->get()
        );
    }

    // GET /api/v1/admin/events/{event} : any event, any status.
    public function show(int $event): EventResource
    {
        return new EventResource(Event::with(self::WITH)->findOrFail($event));
    }

    // GET /api/v1/admin/events/{event}/page : the designed page of the event (any status),
    // exactly as visitors will see it (hidden sections left out).
    public function page(int $event): PageResource
    {
        $model = EventPage::ensure(Event::findOrFail($event))->loadContent();
        $model->setRelation('blocks', $model->blocks->reject(fn($block) => (bool) ($block->look['hidden'] ?? false))->values());

        return new PageResource($model);
    }

    // POST /api/v1/admin/events/{event}/accept : visitors can see it now.
    public function accept(int $event): EventResource
    {
        return $this->answer($event, EventStatus::Accepted, NotificationType::EventAccepted);
    }

    // POST /api/v1/admin/events/{event}/reject : only the owner sees it (he can edit and send again).
    public function reject(int $event): EventResource
    {
        return $this->answer($event, EventStatus::Rejected, NotificationType::EventRejected);
    }

    // DELETE /api/v1/admin/events/{event} : remove any event (e.g. a published one that breaks the rules).
    public function destroy(int $event): Response
    {
        $folders = DB::transaction(function () use ($event) {
            $row = Event::with('profile')->lockForUpdate()->findOrFail($event);

            // The notification keeps the NAME: the event itself will be gone.
            $this->notifications->send($row->profile, NotificationType::EventDeleted, [
                'event_name' => $row->name,
            ]);
            $folders = EventPage::folders($row);
            $row->delete(); // its page goes with it (cascade)

            return $folders;
        });

        foreach ($folders as $folder) {
            Storage::disk('public')->deleteDirectory($folder);
        }

        return response()->noContent();
    }

    // Accept or reject: only a pending event. Already answered = 409 requestAnswered.
    private function answer(int $event, EventStatus $status, NotificationType $type): EventResource
    {
        $row = DB::transaction(function () use ($event, $status, $type) {
            // Locked so two admins cannot answer it together.
            $row = Event::with('profile')->lockForUpdate()->findOrFail($event);
            if ($row->status !== EventStatus::Pending) {
                throw new DomainError('requestAnswered', 409, 'This event was already answered.');
            }

            $row->status = $status;
            $row->save();

            $this->notifications->send($row->profile, $type, [
                'event_id' => $row->id,
                'event_name' => $row->name,
            ]);

            return $row;
        });

        return new EventResource($row->load(self::WITH));
    }
}
