<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\JobTitle;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    $this->box = '/api/v1/map/events?south=33&west=36&north=34&east=37';
});

// A helper (the name differs from the helpers of the other test files).
function mapEventFor(float $latitude, float $longitude, EventStatus $status = EventStatus::Accepted, string $name = 'Fair'): Event
{
    $profile = app(ProfileService::class)->create(User::factory()->create(), [
        'display_name' => 'Owner ' . $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ]);

    return Event::unguarded(fn () => Event::create([
        'profile_id' => $profile->id,
        'city_id' => City::first()->id,
        'name' => $name,
        'description' => 'A place to meet',
        'start_date' => now()->toDateString(),
        'end_date' => now()->addDays(3)->toDateString(),
        'latitude' => $latitude,
        'longitude' => $longitude,
        'status' => $status,
    ]));
}

test('the map gets only the accepted events inside the box, with their place', function () {
    $inside = mapEventFor(33.5138, 36.2765, name: 'Damascus fair');
    mapEventFor(36.2021, 37.1343, name: 'Aleppo fair');            // outside the box
    mapEventFor(33.5, 36.3, EventStatus::Pending, 'Waiting fair'); // not accepted

    $this->getJson($this->box)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $inside->id)
        ->assertJsonPath('data.0.name', 'Damascus fair')
        ->assertJsonPath('data.0.latitude', 33.5138)
        ->assertJsonPath('data.0.longitude', 36.2765)
        ->assertJsonPath('meta.more', false);
});

test('the map of events needs the four sides of the box', function () {
    $this->getJson('/api/v1/map/events')->assertStatus(422);
});
