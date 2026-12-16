<?php

namespace App\Services\Assistant;

use Illuminate\Support\Collection;

// The service providers found for an answer, and where they came from.
final class ProviderMatches
{
    // In the city the user named.
    public const IN_CITY = 'city';
    // The user named a city, but nobody there has the job title: these are in other cities.
    public const OTHER_CITIES = 'other_cities';
    // No city named.
    public const ANYWHERE = 'anywhere';
    // Nobody has the job title: these have another job title of the same field.
    public const RELATED = 'related';
    // The job titles are known, but nobody has them or a related one.
    public const NONE = 'none';

    public function __construct(
        public readonly Collection $profiles,
        public readonly string $scope,
    ) {}
}
