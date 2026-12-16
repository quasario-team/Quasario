<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('public');

    // The owner: a verified profile.
    $this->owner = User::factory()->create();
    $this->profile = app(ProfileService::class)->create($this->owner, [
        'display_name' => 'Ali Shop',
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);
    $this->profile->forceFill(['is_verified' => true])->save();

    // The admin.
    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;
});

// Helpers for these tests (the names must differ from the helpers of other test files).
// An event of the owner profile, made directly in the database (with its page).
function eventsTestMake($test, string $name, EventStatus $status, array $changes = []): Event
{
    $event = new Event(array_merge([
        'name' => $name,
        'description' => 'About ' . $name,
        'start_date' => now()->addDay()->toDateString(),
        'end_date' => now()->addDays(3)->toDateString(),
        'latitude' => 33.5,
        'longitude' => 36.3,
    ], $changes));
    $event->profile_id = $test->profile->id;
    $event->city_id = $changes['city_id'] ?? $test->profile->city_id;
    $event->status = $status;
    $event->save();
    \App\Support\EventPage::ensure($event);

    return $event;
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function eventsTestAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

// ---------- public (a visitor) ----------

test('a visitor sees only accepted events, the newest start date first', function () {
    eventsTestMake($this, 'Old fair', EventStatus::Accepted, ['start_date' => now()->addDay()->toDateString()]);
    eventsTestMake($this, 'New fair', EventStatus::Accepted, [
        'start_date' => now()->addDays(10)->toDateString(),
        'end_date' => now()->addDays(12)->toDateString(),
    ]);
    eventsTestMake($this, 'Waiting fair', EventStatus::Pending);
    eventsTestMake($this, 'Refused fair', EventStatus::Rejected);

    $this->getJson('/api/v1/events')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.name', 'New fair')
        ->assertJsonPath('data.1.name', 'Old fair')
        ->assertJsonPath('data.0.owner.display_name', 'Ali Shop')
        ->assertJsonPath('meta.total', 2);
});

test('the list can be filtered by name and city', function () {
    $otherCity = City::where('id', '!=', $this->profile->city_id)->first();
    eventsTestMake($this, 'Book fair', EventStatus::Accepted);
    eventsTestMake($this, 'Food fair', EventStatus::Accepted, ['city_id' => $otherCity->id]);

    $this->getJson('/api/v1/events?name=book')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Book fair');

    $this->getJson("/api/v1/events?city_id={$otherCity->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Food fair');
});

test('one event: accepted only; pending or banned owner = 404', function () {
    $accepted = eventsTestMake($this, 'Book fair', EventStatus::Accepted);
    $pending = eventsTestMake($this, 'Secret fair', EventStatus::Pending);

    $this->getJson("/api/v1/events/{$accepted->id}")
        ->assertOk()
        ->assertJsonPath('data.description', 'About Book fair')
        ->assertJsonPath('data.page_id', $accepted->page->id);
    $this->getJson("/api/v1/events/{$pending->id}")->assertStatus(404);

    // The owner account is banned: its events disappear.
    $this->owner->forceFill(['status' => User::STATUS_BANNED])->save();
    $this->getJson("/api/v1/events/{$accepted->id}")->assertStatus(404);
    $this->getJson('/api/v1/events')->assertJsonCount(0, 'data');
});

// ---------- admin ----------

test('the admin sees the waiting events, oldest first, and can search by name', function () {
    $first = eventsTestMake($this, 'Book fair', EventStatus::Pending);
    eventsTestMake($this, 'Food fair', EventStatus::Pending);
    eventsTestMake($this, 'Done fair', EventStatus::Accepted);

    eventsTestAs($this, $this->adminToken)
        ->getJson('/api/v1/admin/events')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $first->id);

    eventsTestAs($this, $this->adminToken)
        ->getJson('/api/v1/admin/events?status=accepted')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Done fair');

    eventsTestAs($this, $this->adminToken)
        ->getJson('/api/v1/admin/events?name=food')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Food fair');

    // One event (any status) and its page, even while it waits.
    eventsTestAs($this, $this->adminToken)
        ->getJson("/api/v1/admin/events/{$first->id}")
        ->assertOk()
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.page_id', $first->page->id);
    eventsTestAs($this, $this->adminToken)
        ->getJson("/api/v1/admin/events/{$first->id}/page")
        ->assertOk()
        ->assertJsonPath('data.id', $first->page->id);
});

test('accept makes the event public and notifies the owner', function () {
    $event = eventsTestMake($this, 'Book fair', EventStatus::Pending);

    eventsTestAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/events/{$event->id}/accept")
        ->assertOk()
        ->assertJsonPath('data.status', 'accepted');

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->profile->id);
    expect($notification->type->value)->toBe('event_accepted');
    expect($notification->data['event_name'])->toBe('Book fair');

    eventsTestAs($this, null)->getJson("/api/v1/events/{$event->id}")->assertOk();
});

test('reject keeps it hidden, notifies the owner, and cannot be answered twice', function () {
    $event = eventsTestMake($this, 'Book fair', EventStatus::Pending);

    eventsTestAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/events/{$event->id}/reject")
        ->assertOk()
        ->assertJsonPath('data.status', 'rejected');
    expect(Notification::sole()->type->value)->toBe('event_rejected');

    // Already answered.
    eventsTestAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/events/{$event->id}/accept")
        ->assertStatus(409)
        ->assertJsonPath('code', 'requestAnswered');

    eventsTestAs($this, null)->getJson("/api/v1/events/{$event->id}")->assertStatus(404);
});

test('the admin deletes an event: the owner gets its name in a notification', function () {
    $event = eventsTestMake($this, 'Book fair', EventStatus::Accepted);
    Storage::disk('public')->put("events/{$event->id}/a.png", 'x');

    eventsTestAs($this, $this->adminToken)
        ->deleteJson("/api/v1/admin/events/{$event->id}")
        ->assertNoContent();

    expect(Event::count())->toBe(0);
    Storage::disk('public')->assertMissing("events/{$event->id}/a.png");
    $notification = Notification::sole();
    expect($notification->type->value)->toBe('event_deleted');
    expect($notification->data['event_name'])->toBe('Book fair');
});

test('a normal user cannot use the admin event routes', function () {
    $event = eventsTestMake($this, 'Book fair', EventStatus::Pending);
    $token = $this->owner->createToken('this-device')->plainTextToken;

    eventsTestAs($this, $token)
        ->getJson('/api/v1/admin/events')
        ->assertStatus(403)
        ->assertJsonPath('code', 'notAdmin');
    eventsTestAs($this, $token)
        ->postJson("/api/v1/admin/events/{$event->id}/accept")
        ->assertStatus(403);

    expect($event->refresh()->status)->toBe(EventStatus::Pending);
});
