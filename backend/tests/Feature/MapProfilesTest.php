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
    // A box around Damascus (the part of the map on the screen).
    $this->box = '/api/v1/map/profiles?south=33&west=36&north=34&east=37';
});

// Helper for these tests (the name must differ from the helpers of other test files).
// $latitude = null means "this profile has no location".
function mapTestProfile(string $name, ?float $latitude, ?float $longitude, ?City $city = null, ?JobTitle $title = null)
{
    $profile = app(ProfileService::class)->create(User::factory()->create(), [
        'display_name' => $name,
        'job_title_id' => ($title ?? JobTitle::first())->id,
        'city_id' => ($city ?? City::first())->id,
    ]);

    if ($latitude !== null) {
        $profile->location()->create(['latitude' => $latitude, 'longitude' => $longitude]);
    }

    return $profile;
}

test('the map gets only the profiles with a location inside the box, with their place', function () {
    $inside = mapTestProfile('Damascus shop', 33.5138, 36.2765);
    mapTestProfile('Aleppo shop', 36.2021, 37.1343); // outside the box
    mapTestProfile('No location', null, null);

    $this->getJson($this->box)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $inside->id)
        ->assertJsonPath('data.0.display_name', 'Damascus shop')
        ->assertJsonPath('data.0.latitude', 33.5138)
        ->assertJsonPath('data.0.longitude', 36.2765)
        ->assertJsonPath('meta.more', false);
});

test('a pin has no private data of the account', function () {
    mapTestProfile('Damascus shop', 33.5138, 36.2765);

    $pin = $this->getJson($this->box)->assertOk()->json('data.0');

    expect($pin)->not->toHaveKeys(['user_id', 'is_active', 'email', 'phone']);
});

test('verified profiles come first, then the newest', function () {
    $old = mapTestProfile('Old', 33.5, 36.3);
    $new = mapTestProfile('New', 33.6, 36.4);
    $verified = mapTestProfile('Verified', 33.7, 36.5);
    Profile::whereKey($verified->id)->update(['is_verified' => true]);

    $this->getJson($this->box)
        ->assertOk()
        ->assertJsonPath('data.0.id', $verified->id)
        ->assertJsonPath('data.1.id', $new->id)
        ->assertJsonPath('data.2.id', $old->id);
});

test('the search filters work on the map too', function () {
    $cities = City::orderBy('id')->get();
    $titles = JobTitle::orderBy('id')->get();
    $wanted = mapTestProfile('Sami electric', 33.5, 36.3, $cities[0], $titles[0]);
    mapTestProfile('Omar', 33.6, 36.4, $cities[1], $titles[0]);
    mapTestProfile('Rami', 33.7, 36.5, $cities[0], $titles->last());

    $this->getJson($this->box . "&city_id={$cities[0]->id}&job_title_id={$titles[0]->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $wanted->id);

    $this->getJson($this->box . '&q=electric')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $wanted->id);
});

test('a banned account is not on the map', function () {
    $banned = mapTestProfile('Banned shop', 33.5138, 36.2765);
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    $this->getJson($this->box)->assertOk()->assertJsonCount(0, 'data');
});

test('the 4 sides of the box are required', function () {
    $this->getJson('/api/v1/map/profiles')
        ->assertStatus(422)
        ->assertJsonPath('code', 'validationFailed')
        ->assertJsonPath('errors.south.0', 'requiredField')
        ->assertJsonPath('errors.west.0', 'requiredField')
        ->assertJsonPath('errors.north.0', 'requiredField')
        ->assertJsonPath('errors.east.0', 'requiredField');
});

test('a wrong box is refused', function () {
    // north is below south, and the latitude 95 does not exist.
    $this->getJson('/api/v1/map/profiles?south=34&west=36&north=33&east=37')
        ->assertStatus(422)
        ->assertJsonPath('errors.north.0', 'invalidField');

    $this->getJson('/api/v1/map/profiles?south=95&west=36&north=96&east=37')
        ->assertStatus(422)
        ->assertJsonPath('errors.south.0', 'invalidField');
});
