<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
});

// Phase 20: a provider (with a place on the map when $place is given).
function nearestTestProfile(string $name, ?array $place, bool $verified = false): Profile
{
    $profile = app(ProfileService::class)->create(User::factory()->create(), [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);

    if ($place) {
        $profile->location()->create(['latitude' => $place[0], 'longitude' => $place[1]]);
    }
    if ($verified) {
        $profile->forceFill(['is_verified' => true])->save();
    }

    return $profile;
}

// The visitor stands in the middle of Damascus.
const NEAREST_HERE = ['latitude' => 33.5138, 'longitude' => 36.2765];

it('gives the nearest providers first, with the distance', function () {
    nearestTestProfile('Aleppo', [36.2021, 37.1343]);
    nearestTestProfile('Next door', [33.5150, 36.2770]);
    nearestTestProfile('No place', null);
    nearestTestProfile('Mezzeh', [33.5000, 36.2400]);

    $answer = $this->getJson('/api/v1/nearest/profiles?' . http_build_query(NEAREST_HERE))->assertOk();

    expect(collect($answer->json('data'))->pluck('display_name')->all())
        ->toBe(['Next door', 'Mezzeh', 'Aleppo'])
        ->and($answer->json('data.0.distance_km'))->toBeLessThan(1)
        ->and($answer->json('data.2.distance_km'))->toBeGreaterThan(250)
        ->and($answer->json('data.0'))->toHaveKeys(['display_image', 'job_title', 'city', 'rating_average']);
});

it('gives 10 providers at most', function () {
    foreach (range(1, 12) as $number) {
        nearestTestProfile("P{$number}", [33.5138 + $number / 100, 36.2765]);
    }

    $answer = $this->getJson('/api/v1/nearest/profiles?' . http_build_query(NEAREST_HERE))
        ->assertOk()
        ->assertJsonCount(10, 'data');

    expect($answer->json('data.0.display_name'))->toBe('P1')
        ->and($answer->json('data.9.display_name'))->toBe('P10');
});

it('keeps only the providers closer than max_km, or only the verified ones', function () {
    nearestTestProfile('Near', [33.5150, 36.2770]);
    nearestTestProfile('Near verified', [33.5160, 36.2780], verified: true);
    nearestTestProfile('Far verified', [36.2021, 37.1343], verified: true);

    $near = $this->getJson('/api/v1/nearest/profiles?' . http_build_query(NEAREST_HERE + ['max_km' => 3]))->assertOk();
    expect(collect($near->json('data'))->pluck('display_name')->all())->toBe(['Near', 'Near verified']);

    $verified = $this->getJson('/api/v1/nearest/profiles?' . http_build_query(NEAREST_HERE + ['verified' => 1]))->assertOk();
    expect(collect($verified->json('data'))->pluck('display_name')->all())->toBe(['Near verified', 'Far verified']);
});

it('hides banned accounts and needs the place of the visitor', function () {
    $banned = nearestTestProfile('Banned', [33.5150, 36.2770]);
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    $this->getJson('/api/v1/nearest/profiles?' . http_build_query(NEAREST_HERE))
        ->assertOk()
        ->assertJsonCount(0, 'data');

    $this->getJson('/api/v1/nearest/profiles?latitude=33.5')
        ->assertStatus(422)
        ->assertJsonPath('errors.longitude.0', 'requiredField');
});

it('gives the next 10 with offset, and says when there are more', function () {
    for ($i = 1; $i <= 12; $i++) {
        nearestTestProfile("P{$i}", [33.5 + $i * 0.01, 36.3]);
    }

    $first = $this->getJson('/api/v1/nearest/profiles?latitude=33.5&longitude=36.3')
        ->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('meta.more', true);
    $next = $this->getJson('/api/v1/nearest/profiles?latitude=33.5&longitude=36.3&offset=10')
        ->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('meta.more', false);

    expect($next->json('data.0.distance_km'))->toBeGreaterThanOrEqual($first->json('data.9.distance_km'));
});
