<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Profile\NearestProfilesRequest;
use App\Http\Resources\ProfileCardResource;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

// Phase 20: "The nearest 10 to you" (the solar system of the home page). No login needed.
class NearestProfileController extends Controller
{
    // How many providers the page shows around the visitor.
    public const LIMIT = 10;

    // GET /api/v1/nearest/profiles : the 10 nearest providers that have a location,
    // the nearest first, each with distance_km (1 decimal).
    public function index(NearestProfilesRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $latitude = (float) $filters['latitude'];
        $longitude = (float) $filters['longitude'];

        $query = Profile::query()
            // A banned account is hidden everywhere.
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->whereHas('location')
            ->with(['jobTitle.jobCategory', 'city', 'location'])
            ->withAvg('endorsements', 'rating')
            ->withCount('endorsements');

        if (! empty($filters['verified'])) {
            $query->where('is_verified', true);
        }
        if (! empty($filters['job_title_id'])) {
            $query->where('job_title_id', $filters['job_title_id']);
        }
        if (! empty($filters['job_category_id'])) {
            $query->whereHas('jobTitle', fn(Builder $title) => $title->where('job_category_id', $filters['job_category_id']));
        }

        // The distance is counted in PHP (the same on MariaDB, MySQL and SQLite).
        $profiles = $query->get()
            ->each(fn(Profile $profile) => $profile->setAttribute('distance_km', round($this->distanceKm(
                $latitude,
                $longitude,
                (float) $profile->location->latitude,
                (float) $profile->location->longitude,
            ), 1)))
            ->when(
                ! empty($filters['max_km']),
                fn($list) => $list->filter(fn(Profile $profile) => $profile->distance_km <= (float) $filters['max_km'])
            )
            ->sortBy([['distance_km', 'asc'], ['id', 'asc']])
            ->values();

        // Phase 26: 10 at a time; more = there are farther people after these.
        $offset = (int) ($filters['offset'] ?? 0);
        $more = $profiles->count() > $offset + self::LIMIT;
        $profiles = $profiles->slice($offset, self::LIMIT)->values();

        return response()->json([
            'data' => $profiles->map(fn(Profile $profile) => (new ProfileCardResource($profile))->resolve($request)
                + ['distance_km' => $profile->distance_km])->values(),
            'meta' => ['limit' => self::LIMIT, 'offset' => $offset, 'more' => $more],
        ]);
    }

    // The distance between two points on the Earth (Haversine), in km.
    private function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 6371 * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
