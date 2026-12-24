<?php

namespace App\Http\Controllers\Api;

use App\Enums\EventStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Event\MapEventsRequest;
use App\Http\Requests\Event\SearchEventsRequest;
use App\Http\Resources\EventCardResource;
use App\Http\Resources\EventResource;
use App\Http\Resources\MapEventResource;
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

    // The most pins the map shows at once.
    public const MAP_LIMIT = 200;

    // GET /api/v1/events?name=&city_id=&page=
    // The newest start date first; finished events are hidden.
    public function index(SearchEventsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        // A finished event (its end date has passed) is no longer listed.
        $query = $this->visibleEvents()->with(['city', 'profile', 'page'])
            ->whereDate('end_date', '>=', now()->toDateString());

        if (! empty($filters['city_id'])) {
            $query->where('city_id', $filters['city_id']);
        }
        if (! empty($filters['name'])) {
            $query->where('name', 'like', '%' . self::escapeLike(trim($filters['name'])) . '%');
        }
        if ($request->boolean('upcoming_only')) {
            $query->whereDate('start_date', '>=', now()->toDateString());
        }

        $events = $query
            ->orderByDesc('start_date')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString(); // the next-page link keeps the filters

        return EventCardResource::collection($events);
    }

    // GET /api/v1/map/events?south=&west=&north=&east=&city_id=  (phase 26)
    // The accepted events whose place is inside the part of the map on the screen.
    public function map(MapEventsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $query = $this->visibleEvents()
            ->with(['city', 'profile', 'page'])
            ->whereDate('end_date', '>=', now()->toDateString())
            ->whereBetween('latitude', [$filters['south'], $filters['north']])
            ->whereBetween('longitude', [$filters['west'], $filters['east']]);

        if (! empty($filters['city_id'])) {
            $query->where('city_id', $filters['city_id']);
        }

        // ONE more than the limit: if it comes, there are more pins ("zoom in").
        $events = $query->orderByDesc('start_date')->orderByDesc('id')->limit(self::MAP_LIMIT + 1)->get();
        $more = $events->count() > self::MAP_LIMIT;

        return MapEventResource::collection($events->take(self::MAP_LIMIT))
            ->additional(['meta' => ['limit' => self::MAP_LIMIT, 'more' => $more]]);
    }

    // GET /api/v1/events/{event} : one accepted event (its content = its page).
    // Pending, rejected, or of a banned account = 404 (the owner uses /me/events/{event}).
    public function show(int $event): EventResource
    {
        return new EventResource(
            $this->visibleEvents()->with(['city', 'profile', 'page'])->findOrFail($event)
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
