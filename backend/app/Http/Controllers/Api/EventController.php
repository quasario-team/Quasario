<?php

namespace App\Http\Controllers\Api;

use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Event\SearchEventsRequest;
use App\Http\Resources\EventCardResource;
use App\Http\Resources\EventResource;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

// Phase 7, feature 38: the events a VISITOR can see. No login needed.
// Only accepted events, and never the events of a banned account.
class EventController extends Controller
{
    // How many cards one page has.
    public const PER_PAGE = 12;

    // GET /api/v1/events?name=&city_id=&page=
    // The newest start date first; finished events stay in the list.
    public function index(SearchEventsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $query = $this->visibleEvents()->with(['city', 'profile', 'posts']);

        if (! empty($filters['city_id'])) {
            $query->where('city_id', $filters['city_id']);
        }
        if (! empty($filters['name'])) {
            $query->where('name', 'like', '%' . self::escapeLike(trim($filters['name'])) . '%');
        }

        $events = $query
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString(); // the next-page link keeps the filters

        return EventCardResource::collection($events);
    }

    // GET /api/v1/events/{event} : one accepted event with all its posts.
    // Pending, rejected, or of a banned account = 404 (the owner uses /me/events/{event}).
    public function show(int $event): EventResource
    {
        return new EventResource(
            $this->visibleEvents()->with(['city', 'profile', 'posts'])->findOrFail($event)
        );
    }

    // Accepted events whose owner account is not banned.
    private function visibleEvents(): Builder
    {
        return Event::query()
            ->where('status', EventStatus::Accepted)
            ->whereHas('profile.user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED));
    }

    // In LIKE, "%" means "anything" and "_" means "one letter".
    // A visitor who types them means the real letters, so we put "\" before them.
    public static function escapeLike(string $text): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $text);
    }
}
