<?php

namespace App\Support;

use App\Models\City;

// Phase 26: from a point on the map to the city of the profile.
// Each governorate has one or more centres (the main city and a few far towns).
// The nearest centre wins. Only the cities that exist in the cities table can win.
class NearestCity
{
    // city name => [[latitude, longitude], ...]
    public const CENTERS = [
        'دمشق' => [[33.5138, 36.2765]],
        'ريف دمشق' => [[33.5716, 36.4017], [33.7333, 36.6], [33.7253, 36.0986], [34.0167, 36.7333], [33.3547, 36.2327]],
        'حلب' => [[36.2021, 37.1343], [36.5281, 37.9559]],
        'حمص' => [[34.7324, 36.7137], [34.5584, 38.2845]],
        'حماة' => [[35.1318, 36.7578], [35.0112, 37.053]],
        'اللاذقية' => [[35.5317, 35.7898]],
        'طرطوس' => [[34.889, 35.8866]],
        'إدلب' => [[35.9306, 36.6339]],
        'دير الزور' => [[35.3359, 40.1408], [34.456, 40.4509], [34.4506, 40.9186]],
        'الرقة' => [[35.9528, 39.0079]],
        'الحسكة' => [[36.5024, 40.7477], [37.0522, 41.231]],
        'درعا' => [[32.6189, 36.1021]],
        'السويداء' => [[32.7089, 36.5667]],
        'القنيطرة' => [[33.126, 35.824]],
    ];

    // The City that is nearest to the point, or null when no centre has a city in the table.
    public static function find(float $latitude, float $longitude): ?City
    {
        $cities = City::whereIn('name', array_keys(self::CENTERS))->get()->keyBy('name');

        $best = null;
        $bestKm = INF;
        foreach (self::CENTERS as $name => $centers) {
            if (! $cities->has($name)) {
                continue;
            }
            foreach ($centers as [$centerLat, $centerLng]) {
                $km = self::kilometers($latitude, $longitude, $centerLat, $centerLng);
                if ($km < $bestKm) {
                    $bestKm = $km;
                    $best = $cities->get($name);
                }
            }
        }

        return $best;
    }

    // The straight distance on the earth (Haversine), in kilometres.
    private static function kilometers(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 6371 * 2 * asin(min(1, sqrt($a)));
    }
}
