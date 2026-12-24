<?php

use App\Enums\NotificationType;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\User;
use App\Services\NotificationService;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->mine = notifyTestProfile($this->user, 'Me', active: true);
    $this->notify = app(NotificationService::class);
});

// Helper for these tests (the name must differ from the helpers of other test files).
function notifyTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

test('send saves a notification for the profile and its account', function () {
    $this->notify->send($this->mine, NotificationType::SectionInvitation, ['section_name' => 'Team']);

    $row = Notification::first();
    expect($row->user_id)->toBe($this->user->id);
    expect($row->profile_id)->toBe($this->mine->id);
    expect($row->type)->toBe(NotificationType::SectionInvitation);
    expect($row->data)->toBe(['section_name' => 'Team']);
    expect($row->is_read)->toBeFalse();
});

test('the list shows my notifications newest first with the unread count', function () {
    $this->notify->send($this->mine, NotificationType::MemberLeft, ['actor_name' => 'Sami']);
    $this->notify->send($this->mine, NotificationType::SectionInvitation, ['section_name' => 'Team']);

    $this->withToken($this->token)->getJson('/api/v1/me/notifications')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.type', 'section_invitation')
        ->assertJsonPath('data.0.data.section_name', 'Team')
        ->assertJsonPath('data.0.is_read', false)
        ->assertJsonPath('data.1.type', 'member_left')
        ->assertJsonPath('meta.unread_count', 2)
        ->assertJsonPath('meta.total', 2);
});

test('the list shows the active profile and the whole-account ones, not my other profile', function () {
    $second = notifyTestProfile($this->user, 'My second');
    $this->notify->send($this->mine, NotificationType::MemberLeft);
    $this->notify->send($second, NotificationType::SectionDeleted);
    $this->notify->sendToAccount($this->user, NotificationType::AccountUnbanned);

    $this->withToken($this->token)->getJson('/api/v1/me/notifications')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.type', 'account_unbanned')
        ->assertJsonPath('data.1.type', 'member_left');

    // After switching, the second profile sees its own one (and the whole-account one).
    $this->withToken($this->token)->postJson("/api/v1/me/profiles/{$second->id}/activate")->assertOk();

    $this->withToken($this->token)->getJson('/api/v1/me/notifications')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.1.type', 'section_deleted');
});

test('I never see the notifications of another account', function () {
    $other = notifyTestProfile(User::factory()->create(), 'Sami', active: true);
    $this->notify->send($other, NotificationType::MemberLeft);

    $this->withToken($this->token)->getJson('/api/v1/me/notifications')
        ->assertOk()
        ->assertJsonCount(0, 'data')
        ->assertJsonPath('meta.unread_count', 0);
});

test('read with ids marks only those, read without ids marks all', function () {
    $first = $this->notify->send($this->mine, NotificationType::MemberLeft);
    $this->notify->send($this->mine, NotificationType::SectionDeleted);

    $this->withToken($this->token)->postJson('/api/v1/me/notifications/read', ['ids' => [$first->id]])
        ->assertNoContent();
    expect($first->fresh()->is_read)->toBeTrue();
    expect(Notification::where('is_read', false)->count())->toBe(1);

    $this->withToken($this->token)->postJson('/api/v1/me/notifications/read')->assertNoContent();
    expect(Notification::where('is_read', false)->count())->toBe(0);
});

test('I cannot mark the notification of another account as read', function () {
    $other = notifyTestProfile(User::factory()->create(), 'Sami', active: true);
    $theirs = $this->notify->send($other, NotificationType::MemberLeft);

    $this->withToken($this->token)->postJson('/api/v1/me/notifications/read', ['ids' => [$theirs->id]])
        ->assertNoContent();

    expect($theirs->fresh()->is_read)->toBeFalse();
});

test('wrong ids are refused', function () {
    $this->withToken($this->token)->postJson('/api/v1/me/notifications/read', ['ids' => 'all'])
        ->assertStatus(422)
        ->assertJsonPath('errors.ids.0', 'invalidField');
});

test('a visitor gets 401', function () {
    $this->getJson('/api/v1/me/notifications')
        ->assertUnauthorized()
        ->assertJsonPath('code', 'unauthenticated');
});

test('deleting the profile deletes its notifications', function () {
    $second = notifyTestProfile($this->user, 'My second');
    $this->notify->send($second, NotificationType::MemberLeft);

    $second->delete();

    expect(Notification::count())->toBe(0);
});
