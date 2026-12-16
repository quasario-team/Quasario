<?php

namespace App\Services\Assistant;

use App\Models\Area;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class AssistantService
{
    // How many matching profiles are read before choosing the nearest.
    private const CANDIDATES = 100;

    public function __construct(
        private readonly HttpAiProvider $ai,
        private readonly KeywordAiProvider $keywords,
    ) {}

    // The external AI when AI_API_KEY is set; the keywords when it is not set or when the AI fails.
    public function suggest(string $problem): AiSuggestion
    {
        // Only greetings and small talk: no job title, and no need to ask the AI.
        if (self::smallTalk($problem)) {
            return new AiSuggestion(null, [], AiSuggestion::PROVIDER_KEYWORDS);
        }

        $titles = JobTitle::orderBy('id')->pluck('name', 'id')->all();

        if (filled(config('assistant.ai.key'))) {
            $cacheKey = 'assistant:' . md5(KeywordAiProvider::normalize($problem));
            $saved = Cache::get($cacheKey);
            if (is_array($saved)) {
                return AiSuggestion::fromArray($saved);
            }

            try {
                $suggestion = $this->ai->suggest($problem, $titles);
                Cache::put($cacheKey, $suggestion->toArray(), now()->addMinutes(config('assistant.cache_minutes')));

                return $suggestion;
            } catch (Throwable $error) {
                // Never log the key: only the kind of error and a short message.
                Log::warning('AI assistant failed, keywords used.', [
                    'error' => class_basename($error) . ': ' . Str::limit($error->getMessage(), 200),
                ]);
            }
        }

        return $this->keywords->suggest($problem, $titles);
    }

    // Words of greetings and small talk (normalized). A message made only of them asks for no service.
    private const SMALL_TALK = [
        'كيف', 'كيفك', 'كيفكم', 'حالك', 'حالكم', 'شلونك', 'شو', 'اخبارك', 'الاخبار', 'انت', 'انتي', 'اسمك', 'مين', 'من',
        'مرحبا', 'مرحبتين', 'مرحب', 'اهلا', 'اهلين', 'هلا', 'هاي', 'السلام', 'عليكم', 'سلام', 'وعليكم', 'صباح', 'مساء',
        'الخير', 'النور', 'شكرا', 'كتير', 'جزيلا', 'يسلمو', 'تسلم', 'مشكور', 'يعطيك', 'العافيه', 'تمام', 'منيح', 'الحمدلله',
        'الحمد', 'لله', 'باي', 'وداعا', 'ok', 'okay', 'hi', 'hello', 'hey', 'how', 'are', 'you', 'is', 'it', 'going', 'what',
        's', 'your', 'name', 'who', 'thanks', 'thank', 'good', 'morning', 'evening', 'night', 'bye', 'fine', 'there',
    ];

    public static function smallTalk(string $problem): bool
    {
        $words = array_filter(explode(' ', KeywordAiProvider::normalize($problem)));

        return $words !== [] && array_diff($words, self::SMALL_TALK) === [];
    }

    // English names of the governorates (the Arabic names come from the cities table).
    private const ENGLISH_CITIES = [
        'rural damascus' => 'ريف دمشق',
        'rif dimashq' => 'ريف دمشق',
        'damascus' => 'دمشق',
        'aleppo' => 'حلب',
        'homs' => 'حمص',
        'hama' => 'حماة',
        'latakia' => 'اللاذقية',
        'lattakia' => 'اللاذقية',
        'tartus' => 'طرطوس',
        'tartous' => 'طرطوس',
        'idlib' => 'إدلب',
        'deir ez zor' => 'دير الزور',
        'deir ezzor' => 'دير الزور',
        'raqqa' => 'الرقة',
        'hasakah' => 'الحسكة',
        'hasaka' => 'الحسكة',
        'daraa' => 'درعا',
        'suwayda' => 'السويداء',
        'sweida' => 'السويداء',
        'quneitra' => 'القنيطرة',
    ];

    // Area names that are also common words or exist in many cities: they never point to a city.
    private const VAGUE_AREAS = ['السوق', 'المدينه', 'البعث', 'الرمل', 'الثوره', 'الجامعه', 'الحريه', 'الباب', 'التل', 'الزراعه', 'المطار', 'الضاحيه', 'الكورنيش', 'الملعب', 'السبيل', 'الشريعه', 'المنطقه الصناعيه', 'حي الشمال'];

    // Letters that can stick to the start of a place name: بحمص، والحسكة، للاذقية.
    private const PLACE_PREFIXES = ['', 'ب', 'و', 'وب', 'ل', 'ال'];

    // The city named in the problem: a governorate (Arabic or English), or a well-known area of one.
    public function city(string $problem): ?City
    {
        $text = ' ' . KeywordAiProvider::normalize($problem) . ' ';

        $cities = City::all()->sortByDesc(fn(City $city) => mb_strlen($city->name));
        foreach ($cities as $city) {
            if ($this->names($text, KeywordAiProvider::normalize($city->name))) {
                return $city;
            }
        }

        foreach (self::ENGLISH_CITIES as $english => $arabic) {
            if (str_contains($text, " {$english} ")) {
                return $cities->firstWhere('name', $arabic);
            }
        }

        $areas = Area::with('city')->get()
            ->groupBy(fn(Area $area) => KeywordAiProvider::normalize($area->name))
            ->filter(fn(Collection $same, string $name) => $same->count() === 1 && ! in_array($name, self::VAGUE_AREAS, true))
            ->sortByDesc(fn(Collection $same, string $name) => mb_strlen($name));
        foreach ($areas as $name => $same) {
            if ($this->names($text, $name)) {
                return $same->first()->city;
            }
        }

        return null;
    }

    // The visible profiles with these job titles. When the user named a city: that city first, else other cities.
    // When nobody has the job titles: the profiles of the other job titles of the same fields.
    // Order: the nearest first when the place is known, otherwise verified first, then the best stars, then the newest.
    public function providers(array $jobTitleIds, ?float $latitude, ?float $longitude, ?City $city = null): ProviderMatches
    {
        if ($jobTitleIds === []) {
            return new ProviderMatches(collect(), ProviderMatches::NONE);
        }

        if ($city) {
            $profiles = $this->candidates($jobTitleIds, $city->id);
            if ($profiles->isNotEmpty()) {
                return new ProviderMatches($this->nearest($profiles, $latitude, $longitude), ProviderMatches::IN_CITY);
            }
        }

        $profiles = $this->candidates($jobTitleIds);
        if ($profiles->isNotEmpty()) {
            $scope = $city ? ProviderMatches::OTHER_CITIES : ProviderMatches::ANYWHERE;

            return new ProviderMatches($this->nearest($profiles, $latitude, $longitude), $scope);
        }

        $related = JobTitle::whereIn('job_category_id', JobTitle::whereIn('id', $jobTitleIds)->select('job_category_id'))
            ->whereNotIn('id', $jobTitleIds)
            ->pluck('id')
            ->all();
        $profiles = $related === [] ? collect() : $this->candidates($related);
        if ($city) {
            // The related profiles of the named city first (sortBy keeps the old order for equal values).
            $profiles = $profiles->sortBy(fn(Profile $profile) => $profile->city_id === $city->id ? 0 : 1)->values();
        }

        return $profiles->isEmpty()
            ? new ProviderMatches(collect(), ProviderMatches::NONE)
            : new ProviderMatches($this->nearest($profiles, $latitude, $longitude), ProviderMatches::RELATED);
    }

    private function candidates(array $jobTitleIds, ?int $cityId = null): Collection
    {
        return Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->whereIn('job_title_id', $jobTitleIds)
            ->when($cityId, fn(Builder $query) => $query->where('city_id', $cityId))
            ->with(['jobTitle.jobCategory', 'city', 'location'])
            ->withAvg('endorsements', 'rating')
            ->withCount('endorsements')
            ->orderByDesc('is_verified')
            ->orderByDesc('endorsements_avg_rating')
            ->orderByDesc('id')
            ->limit(self::CANDIDATES)
            ->get();
    }

    private function nearest(Collection $profiles, ?float $latitude, ?float $longitude): Collection
    {
        $nearFirst = $latitude !== null && $longitude !== null;
        foreach ($profiles as $profile) {
            $profile->setAttribute('distance_km', $nearFirst && $profile->location
                ? round($this->distanceKm($latitude, $longitude, $profile->location->latitude, $profile->location->longitude), 1)
                : null);
        }

        if ($nearFirst) {
            // No location = after all the profiles that have one (sortBy keeps the old order for equal values).
            $profiles = $profiles->sortBy(fn(Profile $profile) => $profile->distance_km ?? INF)->values();
        }

        return $profiles->take(config('assistant.max_providers'))->values();
    }

    // The place name is a whole word of the text, maybe with a letter stuck to its start.
    private function names(string $text, string $name): bool
    {
        foreach (self::PLACE_PREFIXES as $prefix) {
            if (str_contains($text, ' ' . $prefix . $name . ' ')) {
                return true;
            }
        }
        // "اللاذقيه" after ب or ل: "باللاذقيه", "للاذقيه".
        return str_starts_with($name, 'ال') && str_contains($text, ' لل' . mb_substr($name, 2) . ' ');
    }

    // The distance between two points on the Earth (Haversine).
    private function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 6371 * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }
}
