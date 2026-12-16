<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Profile\MapProfilesRequest;
use App\Http\Requests\Profile\SearchProfilesRequest;
use App\Http\Resources\MapProfileResource;
use App\Http\Resources\ProfileCardResource;
use App\Http\Resources\PublicProfileResource;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PublicProfileController extends Controller
{
    // How many cards one page of results has.
    public const PER_PAGE = 12;

    // The most pins the map gets at one time (so the browser stays fast).
    public const MAP_LIMIT = 200;

    // GET /api/v1/profiles : search the service providers. No login needed.
    // ?q=      words in the name, the bio or the job title
    // ?city_id= ?area_id= ?job_category_id= ?job_title_id=   filters (all optional)
    // ?page=   page number (12 cards per page)
    // ?per_page=6   phase 23: 6 cards per page instead of 12
    // ?seed=123     phase 26: a random order; the same seed gives the same order on every page
    public function index(SearchProfilesRequest $request): AnonymousResourceCollection
    {
        $query = $this->visibleProfiles()
            ->with(['jobTitle.jobCategory', 'city', 'area'])
            // Phase 5: the average stars and how many endorsements, for the card and the order.
            ->withAvg('endorsements', 'rating')   // -> endorsements_avg_rating
            ->withCount('endorsements');          // -> endorsements_count
        $this->applyFilters($query, $request->validated());

        $seed = $request->validated('seed');
        if ($seed) {
            // A shuffle that stays the same for the same seed, so the next pages never
            // repeat or miss a card: (id x id x a + id x b) mod a prime, a and b made from the seed.
            // Plain arithmetic, so it works the same on MariaDB, MySQL 8 and SQLite.
            $a = ((int) $seed % 99991) + 7;
            $b = (intdiv((int) $seed, 7) % 99989) + 13;
            $query->orderByRaw('(profiles.id * profiles.id * ? + profiles.id * ?) % 1000003', [$a, $b])
                ->orderByDesc('id');
        } else {
            $query
                ->orderByDesc('is_verified')             // verified providers first
                ->orderByDesc('endorsements_avg_rating') // then the best stars (no stars = last)
                ->orderByDesc('id');                     // then the newest
        }

        $profiles = $query
            ->paginate($request->validated('per_page') ?? self::PER_PAGE)
            ->withQueryString();         // the next-page link keeps the filters

        return ProfileCardResource::collection($profiles);
    }

    // GET /api/v1/map/profiles : the pins of the part of the map on the screen. No login needed.
    // ?south= ?west= ?north= ?east=   the 4 sides of the map (required)
    // + the same filters as the search. Only profiles that have a location.
    public function map(MapProfilesRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();

        $query = $this->visibleProfiles()
            ->with(['jobTitle.jobCategory', 'city', 'area', 'location'])
            // Only profiles with a location INSIDE the box on the screen.
            ->whereHas('location', function (Builder $location) use ($filters) {
                $location->whereBetween('latitude', [$filters['south'], $filters['north']])
                    ->whereBetween('longitude', [$filters['west'], $filters['east']]);
            });
        $this->applyFilters($query, $filters);

        // We ask for ONE more than the limit: if it comes, we know there are more pins.
        $profiles = $query
            ->orderByDesc('is_verified')
            ->orderByDesc('id')
            ->limit(self::MAP_LIMIT + 1)
            ->get();

        $more = $profiles->count() > self::MAP_LIMIT;

        return MapProfileResource::collection($profiles->take(self::MAP_LIMIT))
            // "more": true tells the map "zoom in to see all of them".
            ->additional(['meta' => ['limit' => self::MAP_LIMIT, 'more' => $more]]);
    }

    // GET /api/v1/profiles/{profile} : the page of a service provider. No login needed.
    public function show(int $profile): PublicProfileResource
    {
        $model = $this->visibleProfiles()
            // Load everything the page shows in a few queries (not one query per link or picture).
            ->with([
                'jobTitle.jobCategory',
                'city',
                'area',
                'socialLinks',
                'galleryImages' => fn($query) => $query->orderByDesc('id'),
                'location',
                // Phase 4: the sections, the oldest first, with their members.
                'sections' => fn($query) => $query->orderBy('id'),
                // A member from a banned account is hidden, like everywhere else.
                'sections.memberProfiles' => fn($query) => $query->whereHas(
                    'user',
                    fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED)
                ),
                'sections.memberProfiles.jobTitle.jobCategory',
                'sections.memberProfiles.city',
                // Phase 5: the endorsements, the newest first, with the card of each endorser and the pictures.
                'endorsements' => fn($query) => $query->orderByDesc('endorsements.id'),
                'endorsements.request.endorser.user',
                'endorsements.request.endorser.jobTitle.jobCategory',
                'endorsements.request.endorser.city',
                'endorsements.request.images',
            ])
            ->findOrFail($profile);

        // An endorsement written by a banned account is hidden (and not counted in the stars).
        $model->setRelation('endorsements', $model->endorsements->filter(
            fn($endorsement) => $endorsement->request->endorser->user->status !== User::STATUS_BANNED
        )->values());

        return new PublicProfileResource($model);
    }

    // The profiles a visitor may see: a banned account is hidden everywhere.
    private function visibleProfiles(): Builder
    {
        return Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED));
    }

    // The filters of the search; the map uses the same ones.
    private function applyFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['city_id'])) {
            $query->where('city_id', $filters['city_id']);
        }
        if (! empty($filters['area_id'])) {
            $query->where('area_id', $filters['area_id']);
        }
        if (! empty($filters['job_title_id'])) {
            $query->where('job_title_id', $filters['job_title_id']);
        }
        if (! empty($filters['job_category_id'])) {
            // The profile has a job title; the title belongs to a job field (category).
            $query->whereHas('jobTitle', fn(Builder $title) => $title->where('job_category_id', $filters['job_category_id']));
        }
        if (! empty($filters['q'])) {
            $words = '%' . $this->escapeLike(trim($filters['q'])) . '%';
            // Brackets around the OR: (name LIKE ... OR bio LIKE ... OR job title LIKE ...)
            $query->where(function (Builder $search) use ($words) {
                $search->where('display_name', 'like', $words)
                    ->orWhere('bio', 'like', $words)
                    ->orWhereHas('jobTitle', fn(Builder $title) => $title->where('name', 'like', $words));
            });
        }
    }

    // In LIKE, "%" means "anything" and "_" means "one letter".
    // A visitor who types them means the real letters, so we put "\" before them.
    private function escapeLike(string $text): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $text);
    }
}
