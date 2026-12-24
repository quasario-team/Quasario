<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\ProfilePage;
use App\Models\JobTitle;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('public'); // the pictures go to a fake disk

    // A VERIFIED profile (only those can make events).
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = eventTestProfile($this->user, 'Ali Shop', verified: true);

    $this->url = '/api/v1/me/events';
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function eventTestProfile(User $user, string $name, bool $verified = false)
{
    $profile = app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);
    if ($verified) {
        $profile->forceFill(['is_verified' => true, 'verified_at' => now()])->save();
    }

    return $profile;
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function eventTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

function eventTestPng(string $name = 'poster.png'): UploadedFile
{
    // A real 1 x 1 PNG picture (no GD extension needed).
    return UploadedFile::fake()->createWithContent($name, base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ));
}

// A good form; $changes replaces some fields (null = leave the field out).
function eventTestForm(array $changes = []): array
{
    $form = array_merge([
        'name' => 'Winter sale',
        'description' => 'Everything at half price.',
        'start_date' => now()->addDay()->toDateString(),
        'end_date' => now()->addDays(5)->toDateString(),
        'latitude' => 33.5138,
        'longitude' => 36.2765,
    ], $changes);

    return array_filter($form, fn($value) => $value !== null);
}

function eventTestCreate($test, array $changes = [])
{
    return eventTestAs($test, $test->token)
        ->post($test->url, eventTestForm($changes), ['Accept' => 'application/json']);
}

test('a verified profile creates an event: it waits for an admin, with its own empty page', function () {
    eventTestCreate($this, ['name' => '  Winter sale  '])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Winter sale') // the spaces are cut
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.city.id', $this->profile->city_id) // copied from the profile
        ->assertJsonPath('data.owner.id', $this->profile->id)
        ->assertJsonPath('data.latitude', 33.5138)
        ->assertJsonPath('data.page_id', ProfilePage::sole()->id)
        ->assertJsonMissingPath('data.posts');

    expect(ProfilePage::sole()->title)->toBe('Winter sale');

    // It is in my list (no card picture yet).
    eventTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.image', null);
});

test('the form is checked: required fields and dates', function () {
    // Nothing sent.
    eventTestAs($this, $this->token)
        ->postJson($this->url, [])
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'requiredField')
        ->assertJsonPath('errors.latitude.0', 'requiredField');

    // A new event cannot start in the past.
    eventTestCreate($this, ['start_date' => now()->subDay()->toDateString()])
        ->assertStatus(422)
        ->assertJsonPath('errors.start_date.0', 'invalidField');

    // The end cannot be before the start.
    eventTestCreate($this, [
        'start_date' => now()->addDays(5)->toDateString(),
        'end_date' => now()->addDays(2)->toDateString(),
    ])
        ->assertStatus(422)
        ->assertJsonPath('errors.end_date.0', 'invalidField');

    expect(Event::count())->toBe(0);
});

test('a profile that is not verified cannot manage events', function () {
    $this->profile->forceFill(['is_verified' => false])->save();

    eventTestCreate($this)
        ->assertStatus(403)
        ->assertJsonPath('code', 'notVerified');
    eventTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertStatus(403)
        ->assertJsonPath('code', 'notVerified');

    expect(Event::count())->toBe(0);
});

test('editing my event sends it back to the admin and renames its page', function () {
    $id = eventTestCreate($this)->json('data.id');
    Event::whereKey($id)->update(['status' => EventStatus::Accepted]); // as if an admin accepted it

    eventTestAs($this, $this->token)
        ->post("{$this->url}/{$id}", eventTestForm(['name' => 'Big winter sale']), ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Big winter sale')
        ->assertJsonPath('data.status', 'pending'); // back to the admin

    expect(ProfilePage::sole()->title)->toBe('Big winter sale');
});

test('the posts address is gone', function () {
    eventTestAs($this, $this->token)->deleteJson('/api/v1/me/posts/1')->assertNotFound();
});

test('deleting my event removes it, its page and their pictures', function () {
    $id = eventTestCreate($this, ['card_image' => eventTestPng('card.png')])->json('data.id');
    $page = ProfilePage::sole();
    Storage::disk('public')->put("pages/{$page->id}/a.png", 'x');
    $card = Event::sole()->card_image;

    eventTestAs($this, $this->token)
        ->deleteJson("{$this->url}/{$id}")
        ->assertNoContent();

    expect(Event::count())->toBe(0)
        ->and(ProfilePage::count())->toBe(0);
    Storage::disk('public')->assertMissing($card);
    Storage::disk('public')->assertMissing("pages/{$page->id}/a.png");
});

test('the event of someone else is not found', function () {
    $id = eventTestCreate($this)->json('data.id');

    $other = User::factory()->create();
    $otherToken = $other->createToken('this-device')->plainTextToken;
    eventTestProfile($other, 'Sami Store', verified: true);

    eventTestAs($this, $otherToken)->getJson("{$this->url}/{$id}")->assertStatus(404);
    eventTestAs($this, $otherToken)
        ->post("{$this->url}/{$id}", eventTestForm(), ['Accept' => 'application/json'])
        ->assertStatus(404);
    eventTestAs($this, $otherToken)->deleteJson("{$this->url}/{$id}")->assertStatus(404);
    eventTestAs($this, $otherToken)->postJson("{$this->url}/{$id}/page")->assertStatus(404);

    expect(Event::count())->toBe(1);
});

test('a visitor and an admin cannot use it', function () {
    app('auth')->forgetGuards();
    $this->getJson($this->url)->assertStatus(401);

    $admin = User::factory()->admin()->create();
    eventTestAs($this, $admin->createToken('this-device')->plainTextToken)
        ->getJson($this->url)
        ->assertStatus(403)
        ->assertJsonPath('code', 'adminNotAllowed');
});

test('the event page is the same page every time', function () {
    $id = eventTestCreate($this)->assertCreated()->json('data.id');
    $pageId = eventTestAs($this, $this->token)->postJson("{$this->url}/{$id}/page")->assertOk()->json('data.page_id');

    expect(ProfilePage::find($pageId)->event_id)->toBe($id)
        ->and(ProfilePage::count())->toBe(1);
    eventTestAs($this, $this->token)->postJson("{$this->url}/{$id}/page")->assertJsonPath('data.page_id', $pageId);
    eventTestAs($this, $this->token)->getJson("/api/v1/me/pages/{$pageId}")->assertOk()->assertJsonPath('data.event.id', $id);
    // Waiting for the admin: visitors cannot open it yet.
    app('auth')->forgetGuards();
    $this->getJson("/api/v1/pages/{$pageId}")->assertNotFound();
});
