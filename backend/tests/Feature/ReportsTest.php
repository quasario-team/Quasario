<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\Report;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);

    // The owner of the content: one profile + one accepted event.
    $this->owner = User::factory()->create();
    $this->ownerProfile = reportsTestProfile($this->owner, 'Ali Shop', active: true);
    $this->event = reportsTestEvent($this->ownerProfile, EventStatus::Accepted);

    // The account that reports.
    $this->reporter = User::factory()->create();
    reportsTestProfile($this->reporter, 'Sara', active: true);
    $this->token = $this->reporter->createToken('this-device')->plainTextToken;
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function reportsTestProfile(User $user, string $name, bool $active = false): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

function reportsTestEvent(Profile $profile, EventStatus $status): Event
{
    $event = new Event([
        'name' => 'Book fair',
        'description' => 'Many books',
        'start_date' => now()->addDay()->toDateString(),
        'end_date' => now()->addDays(2)->toDateString(),
        'latitude' => 33.5,
        'longitude' => 36.3,
    ]);
    $event->profile_id = $profile->id;
    $event->city_id = $profile->city_id;
    $event->status = $status;
    $event->save();

    return $event;
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function reportsTestAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('lets an account report a profile and an event', function () {
    $targets = [
        ['profile', $this->ownerProfile->id, 'profile_id'],
        ['event', $this->event->id, 'event_id'],
    ];

    foreach ($targets as [$type, $id, $column]) {
        reportsTestAs($this, $this->token)->postJson('/api/v1/reports', [
            'target_type' => $type,
            'target_id' => $id,
            'reason' => 'This breaks the rules.',
        ])->assertCreated()->assertJsonPath('data.status', 'pending');

        $report = Report::latest('id')->first();
        expect($report->reporter_id)->toBe($this->reporter->id)
            ->and($report->target_type->value)->toBe($type)
            ->and($report->{$column})->toBe($id);
    }

    expect(Report::count())->toBe(2);
});

it('allows only one waiting report per account and content', function () {
    $body = ['target_type' => 'event', 'target_id' => $this->event->id, 'reason' => 'Fake event here.'];

    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body)->assertCreated();
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body)
        ->assertStatus(409)->assertJsonPath('code', 'alreadyReported');

    // After an admin answered, the same account may report it again.
    Report::query()->update(['status' => 'dismissed']);
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body)->assertCreated();

    // Another account may report the same event too.
    $other = User::factory()->create();
    reportsTestAs($this, $other->createToken('x')->plainTextToken)
        ->postJson('/api/v1/reports', $body)->assertCreated();

    expect(Report::count())->toBe(3);
});

it('refuses to report content of my own account', function () {
    // A second profile of the OWNER account reports the first one: same account = own content.
    reportsTestProfile($this->owner, 'Ali Cafe');
    $ownerToken = $this->owner->createToken('x')->plainTextToken;

    reportsTestAs($this, $ownerToken)->postJson('/api/v1/reports', [
        'target_type' => 'profile',
        'target_id' => $this->ownerProfile->id,
        'reason' => 'Testing my own page.',
    ])->assertStatus(409)->assertJsonPath('code', 'ownContent');

    expect(Report::count())->toBe(0);
});

it('cannot report what a visitor cannot see', function () {
    $waiting = reportsTestEvent($this->ownerProfile, EventStatus::Pending);
    $body = fn($type, $id) => ['target_type' => $type, 'target_id' => $id, 'reason' => 'Bad content.'];

    // An event that is not accepted.
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body('event', $waiting->id))
        ->assertNotFound()->assertJsonPath('code', 'notFound');
    // Posts are gone: a post is not something that can be reported.
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body('post', 1))
        ->assertStatus(422)->assertJsonPath('errors.target_type.0', 'invalidField');
    // Something that does not exist.
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body('profile', 99999))
        ->assertNotFound();

    // The owner is banned: the page and the event are hidden.
    $this->owner->forceFill(['status' => User::STATUS_BANNED])->save();
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body('profile', $this->ownerProfile->id))
        ->assertNotFound();
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', $body('event', $this->event->id))
        ->assertNotFound();

    expect(Report::count())->toBe(0);
});

it('checks the fields of a report', function () {
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', [
        'target_type' => 'message',
        'target_id' => 'abc',
    ])->assertStatus(422)
        ->assertJsonPath('errors.target_type.0', 'invalidField')
        ->assertJsonPath('errors.target_id.0', 'invalidField')
        ->assertJsonPath('errors.reason.0', 'requiredField');

    // Too short and too long.
    foreach (['Bad', str_repeat('a', 501)] as $reason) {
        reportsTestAs($this, $this->token)->postJson('/api/v1/reports', [
            'target_type' => 'profile',
            'target_id' => $this->ownerProfile->id,
            'reason' => $reason,
        ])->assertStatus(422)->assertJsonPath('errors.reason.0', 'invalidField');
    }
});

it('needs a signed-in account that is not an admin', function () {
    $body = ['target_type' => 'profile', 'target_id' => $this->ownerProfile->id, 'reason' => 'Bad content.'];

    reportsTestAs($this, null)->postJson('/api/v1/reports', $body)->assertUnauthorized();

    $admin = User::factory()->admin()->create();
    reportsTestAs($this, $admin->createToken('x')->plainTextToken)
        ->postJson('/api/v1/reports', $body)
        ->assertForbidden()->assertJsonPath('code', 'adminNotAllowed');

    expect(Report::count())->toBe(0);
});

it('removes the reports when the content is deleted', function () {
    reportsTestAs($this, $this->token)->postJson('/api/v1/reports', [
        'target_type' => 'event',
        'target_id' => $this->event->id,
        'reason' => 'Bad event here.',
    ])->assertCreated();

    $this->event->delete(); // the report goes with the event

    expect(Report::count())->toBe(0);
});
