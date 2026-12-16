<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\Profile;
use App\Models\Report;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('public');

    // The owner of the content: one profile + one accepted event with its page.
    $this->owner = User::factory()->create();
    $this->ownerProfile = adminReportsProfile($this->owner, 'Ali Shop', active: true);
    $this->event = adminReportsEvent($this->ownerProfile, 'Book fair');

    // The account that reports.
    $this->reporter = User::factory()->create();
    adminReportsProfile($this->reporter, 'Sara', active: true);

    // The admin.
    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function adminReportsProfile(User $user, string $name, bool $active = false): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// An accepted event with its page; a real (fake) picture in the event folder and in the page folder.
function adminReportsEvent(Profile $profile, string $name): Event
{
    $event = new Event([
        'name' => $name,
        'description' => 'About ' . $name,
        'start_date' => now()->addDay()->toDateString(),
        'end_date' => now()->addDays(2)->toDateString(),
        'latitude' => 33.5,
        'longitude' => 36.3,
    ]);
    $event->profile_id = $profile->id;
    $event->city_id = $profile->city_id;
    $event->status = EventStatus::Accepted;
    $event->save();
    Storage::disk('public')->put("events/{$event->id}/1.png", 'picture');
    $page = \App\Support\EventPage::ensure($event);
    Storage::disk('public')->put("pages/{$page->id}/1.png", 'picture');

    return $event;
}

// A waiting report of the reporter, made directly in the database.
function adminReportsMake(User $reporter, string $type, int $id): Report
{
    $column = ['profile' => 'profile_id', 'event' => 'event_id'][$type];
    $report = new Report(['reason' => "Bad {$type} here."]);
    $report->reporter_id = $reporter->id;
    $report->target_type = $type;
    $report->{$column} = $id;
    $report->status = 'pending';
    $report->save();

    return $report;
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function adminReportsAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('lists the waiting reports the oldest first, the dismissed ones the newest first', function () {
    $first = adminReportsMake($this->reporter, 'profile', $this->ownerProfile->id);
    $second = adminReportsMake($this->reporter, 'event', $this->event->id);
    $old = adminReportsMake($this->reporter, 'event', $this->event->id);
    $old->forceFill(['status' => 'dismissed'])->save();

    adminReportsAs($this, $this->adminToken)->getJson('/api/v1/admin/reports')
        ->assertOk()
        ->assertJsonPath('data.0.id', $first->id)
        ->assertJsonPath('data.1.id', $second->id)
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.total', 2)
        // The target of each kind: a profile card, an event card.
        ->assertJsonPath('data.0.target.display_name', 'Ali Shop')
        ->assertJsonPath('data.1.target.name', 'Book fair')
        ->assertJsonPath('data.1.owner.account_id', $this->owner->id)
        ->assertJsonPath('data.0.reporter.username', $this->reporter->username);

    adminReportsAs($this, $this->adminToken)->getJson('/api/v1/admin/reports?status=dismissed')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $old->id);

    adminReportsAs($this, $this->adminToken)->getJson('/api/v1/admin/reports?status=open')
        ->assertStatus(422)->assertJsonPath('errors.status.0', 'invalidField');
});

it('shows one report', function () {
    $report = adminReportsMake($this->reporter, 'event', $this->event->id);

    adminReportsAs($this, $this->adminToken)->getJson("/api/v1/admin/reports/{$report->id}")
        ->assertOk()
        ->assertJsonPath('data.target_type', 'event')
        ->assertJsonPath('data.reason', 'Bad event here.')
        ->assertJsonPath('data.owner.display_name', 'Ali Shop');

    adminReportsAs($this, $this->adminToken)->getJson('/api/v1/admin/reports/99999')->assertNotFound();
});

it('dismisses a report and tells the reporter', function () {
    $report = adminReportsMake($this->reporter, 'profile', $this->ownerProfile->id);

    adminReportsAs($this, $this->adminToken)->postJson("/api/v1/admin/reports/{$report->id}/dismiss")
        ->assertOk()->assertJsonPath('data.status', 'dismissed');

    $report->refresh();
    expect($report->handled_by)->toBe($this->admin->id)
        ->and($report->handled_at)->not->toBeNull();

    $note = Notification::where('user_id', $this->reporter->id)->where('type', 'report_dismissed')->first();
    expect($note)->not->toBeNull()
        ->and($note->profile_id)->toBeNull()
        ->and($note->data['target_name'])->toBe('Ali Shop');

    // Already answered: a second answer is refused, and the content stays.
    adminReportsAs($this, $this->adminToken)->postJson("/api/v1/admin/reports/{$report->id}/dismiss")
        ->assertStatus(409)->assertJsonPath('code', 'reportHandled');
    adminReportsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/reports/{$report->id}/content")
        ->assertStatus(409)->assertJsonPath('code', 'reportHandled');
    expect(Profile::find($this->ownerProfile->id))->not->toBeNull();
});

it('deletes a reported event with its pictures and its other reports', function () {
    $report = adminReportsMake($this->reporter, 'event', $this->event->id);
    $other = User::factory()->create();
    adminReportsMake($other, 'event', $this->event->id);

    adminReportsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/reports/{$report->id}/content")
        ->assertNoContent();

    expect(Event::find($this->event->id))->toBeNull()
        ->and(Report::count())->toBe(0);
    Storage::disk('public')->assertMissing("events/{$this->event->id}/1.png");
    Storage::disk('public')->assertMissing("pages/{$this->event->page->id}/1.png");
    expect(Notification::where('type', 'content_deleted')->first()->data)
        ->toEqual(['target_type' => 'event', 'target_name' => 'Book fair']);
});

it('deletes a reported profile; the only profile takes the whole account', function () {
    // The owner has a second profile: only the reported one goes, the other becomes active.
    $second = adminReportsProfile($this->owner, 'Ali Cafe');
    $report = adminReportsMake($this->reporter, 'profile', $this->ownerProfile->id);

    adminReportsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/reports/{$report->id}/content")
        ->assertNoContent();

    expect(Profile::find($this->ownerProfile->id))->toBeNull()
        ->and(Event::find($this->event->id))->toBeNull() // its events went with it
        ->and($second->refresh()->is_active)->toBeTrue()
        ->and(User::find($this->owner->id))->not->toBeNull();
    $note = Notification::where('user_id', $this->owner->id)->where('type', 'content_deleted')->first();
    expect($note->profile_id)->toBeNull()
        ->and($note->data)->toEqual(['target_type' => 'profile', 'target_name' => 'Ali Shop']);

    // Now Ali Cafe is the ONLY profile: deleting it deletes the account.
    $last = adminReportsMake($this->reporter, 'profile', $second->id);
    adminReportsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/reports/{$last->id}/content")
        ->assertNoContent();

    expect(User::find($this->owner->id))->toBeNull()
        ->and(Profile::where('user_id', $this->owner->id)->count())->toBe(0);
});

it('is only for admins', function () {
    $report = adminReportsMake($this->reporter, 'profile', $this->ownerProfile->id);
    $userToken = $this->reporter->createToken('x')->plainTextToken;

    adminReportsAs($this, null)->getJson('/api/v1/admin/reports')->assertUnauthorized();
    adminReportsAs($this, $userToken)->getJson('/api/v1/admin/reports')
        ->assertForbidden()->assertJsonPath('code', 'notAdmin');
    adminReportsAs($this, $userToken)->deleteJson("/api/v1/admin/reports/{$report->id}/content")
        ->assertForbidden();

    expect(Profile::find($this->ownerProfile->id))->not->toBeNull();
});
