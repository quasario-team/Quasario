<?php

namespace App\Http\Controllers\Api;

use App\Enums\EventStatus;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Event\SaveEventRequest;
use App\Http\Resources\EventCardResource;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\Profile;
use App\Support\EventPage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 7, feature 37: MY ACTIVE PROFILE (it must be VERIFIED) makes and manages its events.
// The form keeps the name, the description, the dates and the place on the map;
// the content (texts, pictures, videos ...) is the PAGE of the event, made with the page builder.
// Every new or changed event waits for an admin (pending) before visitors can see it.
class MyEventController extends Controller
{
    // The city, the owner and the page, loaded in a few queries.
    private const WITH = ['city', 'profile', 'page'];

    // The fields of the form that are saved in the events row.
    private const FIELDS = ['name', 'description', 'start_date', 'end_date', 'latitude', 'longitude'];

    // GET /api/v1/me/events : all my events (pending, accepted, rejected), the newest first.
    public function index(Request $request): AnonymousResourceCollection
    {
        $profile = $this->verifiedProfile($request);

        return EventCardResource::collection(
            $profile->events()->with(self::WITH)->orderByDesc('id')->get()
        );
    }

    // GET /api/v1/me/events/{event} : one of my events (for the edit page).
    public function show(Request $request, int $event): EventResource
    {
        $profile = $this->verifiedProfile($request);

        return new EventResource($profile->events()->with(self::WITH)->findOrFail($event));
    }

    // POST /api/v1/me/events  (multipart: name, description, start_date, end_date,
    // latitude, longitude, card_image) : the event and its empty page.
    public function store(SaveEventRequest $request): JsonResponse
    {
        $profile = $this->verifiedProfile($request);

        $event = DB::transaction(function () use ($request, $profile) {
            $event = new Event($request->safe()->only(self::FIELDS));
            $event->profile_id = $profile->id;
            $event->city_id = $profile->city_id; // ERD: copied from the owner profile
            $event->status = EventStatus::Pending;
            $event->save();

            $this->saveCardImage($request, $event);
            EventPage::ensure($event);

            return $event;
        });

        return (new EventResource($event->load(self::WITH)))->response()->setStatusCode(201);
    }

    // POST /api/v1/me/events/{event}  (multipart: the same fields)
    // Any change sends the event back to the admin (pending). The page title follows the name.
    public function update(SaveEventRequest $request, int $event): EventResource
    {
        $profile = $this->verifiedProfile($request);
        $row = $profile->events()->findOrFail($event); // someone else's event = 404

        DB::transaction(function () use ($request, $row) {
            $row->fill($request->safe()->only(self::FIELDS));
            $row->status = EventStatus::Pending;
            $row->save();

            $this->saveCardImage($request, $row);

            $page = EventPage::ensure($row);
            $page->title = mb_substr($row->name, 0, 100);
            $page->save();
        });

        return new EventResource($row->load(self::WITH));
    }

    // POST /api/v1/me/events/{event}/page : the page of the event (made now if it has none yet).
    public function page(Request $request, int $event): JsonResponse
    {
        $profile = $this->verifiedProfile($request);
        $row = $profile->events()->findOrFail($event);

        return response()->json(['data' => ['page_id' => EventPage::ensure($row)->id]]);
    }

    // DELETE /api/v1/me/events/{event} : the event, its page and their pictures.
    public function destroy(Request $request, int $event): Response
    {
        $profile = $this->verifiedProfile($request);
        $row = $profile->events()->findOrFail($event);

        $folders = EventPage::folders($row);
        $row->delete(); // the page goes with it (cascade)
        foreach ($folders as $folder) {
            Storage::disk('public')->deleteDirectory($folder);
        }

        return response()->noContent();
    }

    // A new card picture replaces the old one (the old file is deleted).
    private function saveCardImage(SaveEventRequest $request, Event $event): void
    {
        if (! $request->hasFile('card_image')) {
            return;
        }
        $old = $event->card_image;
        $event->card_image = $request->file('card_image')->store("events/{$event->id}", 'public');
        $event->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }
    }

    // The profile I am using now. Only a VERIFIED profile can manage events.
    private function verifiedProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }
        if (! $active->is_verified) {
            throw new DomainError('notVerified', 403, 'Only a verified profile can manage events.');
        }

        return $active;
    }
}
