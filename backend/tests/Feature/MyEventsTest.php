<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\EventPost;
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
        'post_image' => eventTestPng(),
        'post_text' => 'Come early!',
    ], $changes);

    return array_filter($form, fn($value) => $value !== null);
}

function eventTestCreate($test, array $changes = [])
{
    return eventTestAs($test, $test->token)
        ->post($test->url, eventTestForm($changes), ['Accept' => 'application/json']);
}

test('a verified profile creates an event: it waits for an admin, with its first post', function () {
    eventTestCreate($this, ['name' => '  Winter sale  '])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Winter sale') // the spaces are cut
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.city.id', $this->profile->city_id) // copied from the profile
        ->assertJsonPath('data.owner.id', $this->profile->id)
        ->assertJsonPath('data.latitude', 33.5138)
        ->assertJsonCount(1, 'data.posts')
        ->assertJsonPath('data.posts.0.text', 'Come early!');

    $post = EventPost::sole();
    Storage::disk('public')->assertExists($post->image_path);
    expect($post->image_path)->toStartWith('events/');

    // It is in my list.
    eventTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.image', '/storage/' . $post->image_path);
});

test('the form is checked: required fields, dates and the picture', function () {
    // Nothing sent.
    eventTestAs($this, $this->token)
        ->postJson($this->url, [])
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'requiredField')
        ->assertJsonPath('errors.post_image.0', 'requiredField');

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

    // A text file is not a picture.
    eventTestCreate($this, ['post_image' => UploadedFile::fake()->createWithContent('a.txt', 'hello')])
        ->assertStatus(422)
        ->assertJsonPath('errors.post_image.0', 'invalidField');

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

test('editing my event sends it back to the admin and can add a post', function () {
    $id = eventTestCreate($this)->json('data.id');
    Event::whereKey($id)->update(['status' => EventStatus::Accepted]); // as if an admin accepted it

    eventTestAs($this, $this->token)
        ->post("{$this->url}/{$id}", eventTestForm([
            'name' => 'Big winter sale',
            'post_image' => eventTestPng('second.png'),
            'post_text' => 'Day two',
        ]), ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Big winter sale')
        ->assertJsonPath('data.status', 'pending') // back to the admin
        ->assertJsonCount(2, 'data.posts');

    // An edit without a new post is fine too.
    eventTestAs($this, $this->token)
        ->post("{$this->url}/{$id}", eventTestForm(['post_image' => null, 'post_text' => null]), ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonCount(2, 'data.posts');

    // A text without a picture is refused.
    eventTestAs($this, $this->token)
        ->post("{$this->url}/{$id}", eventTestForm(['post_image' => null, 'post_text' => 'Only words']), ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.post_image.0', 'requiredField');
});

test('a post can be deleted, but not the last one', function () {
    $id = eventTestCreate($this)->json('data.id');
    $first = EventPost::sole();

    // Only one post: it cannot go.
    eventTestAs($this, $this->token)
        ->deleteJson("/api/v1/me/posts/{$first->id}")
        ->assertStatus(409)
        ->assertJsonPath('code', 'lastPost');

    // Add a second post, then the first one can go (with its file).
    eventTestAs($this, $this->token)
        ->post("{$this->url}/{$id}", eventTestForm(['post_image' => eventTestPng('b.png')]), ['Accept' => 'application/json'])
        ->assertOk();
    eventTestAs($this, $this->token)
        ->deleteJson("/api/v1/me/posts/{$first->id}")
        ->assertNoContent();

    expect(EventPost::count())->toBe(1);
    Storage::disk('public')->assertMissing($first->image_path);
});

test('deleting my event removes it, its posts and their pictures', function () {
    $id = eventTestCreate($this)->json('data.id');
    $path = EventPost::sole()->image_path;

    eventTestAs($this, $this->token)
        ->deleteJson("{$this->url}/{$id}")
        ->assertNoContent();

    expect(Event::count())->toBe(0);
    expect(EventPost::count())->toBe(0);
    Storage::disk('public')->assertMissing($path);
});

test('the event of someone else is not found', function () {
    $id = eventTestCreate($this)->json('data.id');
    $postId = EventPost::sole()->id;

    $other = User::factory()->create();
    $otherToken = $other->createToken('this-device')->plainTextToken;
    eventTestProfile($other, 'Sami Store', verified: true);

    eventTestAs($this, $otherToken)->getJson("{$this->url}/{$id}")->assertStatus(404);
    eventTestAs($this, $otherToken)
        ->post("{$this->url}/{$id}", eventTestForm(), ['Accept' => 'application/json'])
        ->assertStatus(404);
    eventTestAs($this, $otherToken)->deleteJson("{$this->url}/{$id}")->assertStatus(404);
    eventTestAs($this, $otherToken)->deleteJson("/api/v1/me/posts/{$postId}")->assertStatus(404);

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
