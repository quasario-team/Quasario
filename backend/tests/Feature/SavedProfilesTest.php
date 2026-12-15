<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\SavedProfile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->mine = savedTestProfile($this->user, 'Me', active: true);
    $this->other = savedTestProfile(User::factory()->create(), 'Sami', active: true);
    $this->url = "/api/v1/me/saved-profiles/{$this->other->id}";
});

// Helper for these tests (the name must differ from the helpers of other test files).
function savedTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

test('save a profile: the row belongs to my active profile', function () {
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    $row = SavedProfile::first();
    expect($row->profile_id)->toBe($this->mine->id);
    expect($row->saved_profile_id)->toBe($this->other->id);
});

test('saving twice keeps one row', function () {
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    expect(SavedProfile::count())->toBe(1);
});

test('the list shows my saved profiles as cards, the last saved first', function () {
    $third = savedTestProfile(User::factory()->create(), 'Omar', active: true);
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();
    $this->withToken($this->token)->postJson("/api/v1/me/saved-profiles/{$third->id}")->assertNoContent();

    $this->withToken($this->token)->getJson('/api/v1/me/saved-profiles')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.display_name', 'Omar')
        ->assertJsonPath('data.1.display_name', 'Sami')
        ->assertJsonPath('meta.total', 2);
});

test('each of my profiles has its own list', function () {
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    // Switch to my second profile: its list is empty.
    $second = savedTestProfile($this->user, 'My second');
    $this->withToken($this->token)->postJson("/api/v1/me/profiles/{$second->id}/activate")->assertOk();

    $this->withToken($this->token)->getJson('/api/v1/me/saved-profiles')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('the check tells if a profile is saved', function () {
    $this->withToken($this->token)->getJson($this->url)->assertOk()->assertJsonPath('data.saved', false);

    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    $this->withToken($this->token)->getJson($this->url)->assertOk()->assertJsonPath('data.saved', true);
});

test('the check tells if the profile is one of mine', function () {
    $second = savedTestProfile($this->user, 'My second');

    $this->withToken($this->token)->getJson($this->url)->assertOk()->assertJsonPath('data.own', false);
    $this->withToken($this->token)->getJson("/api/v1/me/saved-profiles/{$second->id}")
        ->assertOk()
        ->assertJsonPath('data.own', true);
});

test('delete removes it, and deleting again is not an error', function () {
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    $this->withToken($this->token)->deleteJson($this->url)->assertNoContent();
    $this->withToken($this->token)->deleteJson($this->url)->assertNoContent();

    expect(SavedProfile::count())->toBe(0);
});

test('my own profiles cannot be saved', function () {
    $second = savedTestProfile($this->user, 'My second');

    foreach ([$this->mine, $second] as $own) {
        $this->withToken($this->token)->postJson("/api/v1/me/saved-profiles/{$own->id}")
            ->assertStatus(409)
            ->assertJsonPath('code', 'cannotSaveOwnProfile');
    }

    expect(SavedProfile::count())->toBe(0);
});

test('an unknown profile or a banned account returns notFound, and banned ones leave the list', function () {
    $this->withToken($this->token)->postJson('/api/v1/me/saved-profiles/999999')->assertNotFound();

    $this->withToken($this->token)->postJson($this->url)->assertNoContent();
    $this->other->user->forceFill(['status' => User::STATUS_BANNED])->save();

    $this->withToken($this->token)->getJson('/api/v1/me/saved-profiles')
        ->assertOk()
        ->assertJsonCount(0, 'data');
    $this->withToken($this->token)->postJson($this->url)->assertNotFound();
});

test('a visitor without login cannot use favourites', function () {
    $this->getJson('/api/v1/me/saved-profiles')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'unauthenticated');
});

test('deleting the saved profile removes it from the list', function () {
    $this->withToken($this->token)->postJson($this->url)->assertNoContent();

    $this->other->delete();

    expect(SavedProfile::count())->toBe(0);
});
