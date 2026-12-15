<?php

namespace App\Http\Controllers\Api;

use App\Enums\EventStatus;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Event\SaveEventRequest;
use App\Http\Resources\EventCardResource;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\EventPost;
use App\Models\Profile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 7, feature 37: MY ACTIVE PROFILE (it must be VERIFIED) makes and manages its events.
// Every new or changed event waits for an admin (pending) before visitors can see it.
class MyEventController extends Controller
{
    // The city, the owner and the posts, loaded in a few queries.
    private const WITH = ['city', 'profile', 'posts'];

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

    // GET /api/v1/me/events/{event} : one of my events, with all its posts (for the edit page).
    public function show(Request $request, int $event): EventResource
    {
        $profile = $this->verifiedProfile($request);

        return new EventResource($profile->events()->with(self::WITH)->findOrFail($event));
    }

    // POST /api/v1/me/events  (multipart: name, description, start_date, end_date,
    // latitude, longitude, post_image, post_text)
    public function store(SaveEventRequest $request): JsonResponse
    {
        $profile = $this->verifiedProfile($request);

        $event = DB::transaction(function () use ($request, $profile) {
            $event = new Event($request->safe()->only(self::FIELDS));
            $event->profile_id = $profile->id;
            $event->city_id = $profile->city_id; // ERD: copied from the owner profile
            $event->status = EventStatus::Pending;
            $event->save();

            // The first post: an event always has at least one picture.
            $this->addPost($request, $event);

            return $event;
        });

        return (new EventResource($event->load(self::WITH)))->response()->setStatusCode(201);
    }

    // POST /api/v1/me/events/{event}  (multipart: the same fields + an optional new post)
    // Any change sends the event back to the admin (pending).
    public function update(SaveEventRequest $request, int $event): EventResource
    {
        $profile = $this->verifiedProfile($request);
        $row = $profile->events()->findOrFail($event); // someone else's event = 404

        DB::transaction(function () use ($request, $row) {
            $row->fill($request->safe()->only(self::FIELDS));
            $row->status = EventStatus::Pending;
            $row->save();

            if ($request->hasFile('post_image')) {
                $this->addPost($request, $row);
            }
        });

        return new EventResource($row->load(self::WITH));
    }

    // DELETE /api/v1/me/events/{event} : the event, its posts and their pictures.
    public function destroy(Request $request, int $event): Response
    {
        $profile = $this->verifiedProfile($request);
        $row = $profile->events()->findOrFail($event);

        $row->delete(); // the posts go with it (cascade)
        Storage::disk('public')->deleteDirectory("events/{$row->id}");

        return response()->noContent();
    }

    // DELETE /api/v1/me/posts/{post} : one post of MY event. The last post cannot go.
    public function destroyPost(Request $request, int $post): Response
    {
        $profile = $this->verifiedProfile($request);

        $path = DB::transaction(function () use ($profile, $post) {
            // Only a post of one of MY events; someone else's post = 404.
            $row = EventPost::whereHas('event', fn($event) => $event->where('profile_id', $profile->id))
                ->findOrFail($post);

            // Lock the event: two deletes at the same time cannot remove the last two posts.
            Event::whereKey($row->event_id)->lockForUpdate()->first();
            if (EventPost::where('event_id', $row->event_id)->count() <= 1) {
                throw new DomainError('lastPost', 409, 'An event keeps at least one post.');
            }

            $row->delete();

            return $row->image_path;
        });

        Storage::disk('public')->delete($path);

        return response()->noContent();
    }

    // Saves the picture in storage/app/public/events/{event id}/ and makes the post.
    private function addPost(SaveEventRequest $request, Event $event): void
    {
        $event->posts()->create([
            'image_path' => $request->file('post_image')->store("events/{$event->id}", 'public'),
            'text' => $request->validated('post_text'),
        ]);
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
