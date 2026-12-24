<?php

use App\Enums\InvitationStatus;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\SectionInvitation;
use App\Models\SectionMember;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);

    // The OWNER of the section.
    $this->ownerUser = User::factory()->create();
    $this->ownerToken = $this->ownerUser->createToken('this-device')->plainTextToken;
    $this->owner = inviteTestProfile($this->ownerUser, 'My shop', active: true);
    $this->section = $this->owner->sections()->create(['name' => 'Our team', 'type' => 'team']);

    // The person we invite.
    $this->guestUser = User::factory()->create();
    $this->guestToken = $this->guestUser->createToken('this-device')->plainTextToken;
    $this->guest = inviteTestProfile($this->guestUser, 'Sami Nagar', active: true);

    $this->base = "/api/v1/me/profiles/{$this->owner->id}/sections/{$this->section->id}";
});

// Helper for these tests (the name must differ from the helpers of other test files).
function inviteTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Send the next request as the owner of this token.
// Laravel keeps the user of the PREVIOUS request in memory during one test,
// so we make it forget him first; otherwise the guest would still be seen as the owner.
function inviteTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

// The owner invites the guest; gives back the invitation id.
function inviteTestSend($test): int
{
    return inviteTestAs($test, $test->ownerToken)
        ->postJson("{$test->base}/invitations", ['profile_id' => $test->guest->id])
        ->assertCreated()
        ->json('data.id');
}

test('people search finds names and hides banned accounts', function () {
    $banned = inviteTestProfile(User::factory()->create(), 'Sami Banned', active: true);
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    inviteTestAs($this, $this->ownerToken)->getJson('/api/v1/people?name=sam')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.display_name', 'Sami Nagar');

    // One letter is not enough.
    inviteTestAs($this, $this->ownerToken)->getJson('/api/v1/people?name=s')
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'invalidField');
});

test('the owner invites a profile and the profile gets a notification', function () {
    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->guest->id])
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.profile.display_name', 'Sami Nagar');

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->guest->id);
    expect($notification->type->value)->toBe('section_invitation');
    expect($notification->data['section_name'])->toBe('Our team');
    expect($notification->data['actor_name'])->toBe('My shop');
});

test('a section cannot invite its own profile', function () {
    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->owner->id])
        ->assertStatus(422)
        ->assertJsonPath('code', 'selfSelection');
});

test('the same profile cannot be invited twice or when it is already a member', function () {
    inviteTestSend($this);

    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->guest->id])
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyInvited');

    // He accepts, then a new invitation says "already a member".
    SectionInvitation::query()->update(['status' => 'accepted']);
    SectionMember::create(['section_id' => $this->section->id, 'member_profile_id' => $this->guest->id]);

    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->guest->id])
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyMember');
});

test('inviting a missing or banned profile gives 404', function () {
    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => 99999])
        ->assertNotFound()
        ->assertJsonPath('code', 'profileNotFound');

    $this->guestUser->forceFill(['status' => User::STATUS_BANNED])->save();

    inviteTestAs($this, $this->ownerToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->guest->id])
        ->assertNotFound();
});

test('I cannot invite people to the section of another account', function () {
    inviteTestAs($this, $this->guestToken)
        ->postJson("{$this->base}/invitations", ['profile_id' => $this->guest->id])
        ->assertNotFound();

    expect(SectionInvitation::count())->toBe(0);
});

test('the invited profile sees the invitation in its list', function () {
    inviteTestSend($this);

    inviteTestAs($this, $this->guestToken)->getJson('/api/v1/me/section-invitations')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.section.name', 'Our team')
        ->assertJsonPath('data.0.section.type', 'team')
        ->assertJsonPath('data.0.from.display_name', 'My shop');

    // The owner does not see it in HIS list (it is not for him).
    inviteTestAs($this, $this->ownerToken)->getJson('/api/v1/me/section-invitations')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('accepting makes me a member and tells the owner', function () {
    $id = inviteTestSend($this);

    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/section-invitations/$id/accept")
        ->assertNoContent();

    expect(SectionInvitation::find($id)->status)->toBe(InvitationStatus::Accepted);
    expect(SectionMember::where('member_profile_id', $this->guest->id)->exists())->toBeTrue();

    $toOwner = Notification::where('profile_id', $this->owner->id)->sole();
    expect($toOwner->type->value)->toBe('invitation_accepted');
    expect($toOwner->data['actor_name'])->toBe('Sami Nagar');

    // It is not waiting any more.
    inviteTestAs($this, $this->guestToken)->getJson('/api/v1/me/section-invitations')
        ->assertJsonCount(0, 'data');
});

test('rejecting does not make me a member and tells the owner', function () {
    $id = inviteTestSend($this);

    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/section-invitations/$id/reject")
        ->assertNoContent();

    expect(SectionInvitation::find($id)->status)->toBe(InvitationStatus::Rejected);
    expect(SectionMember::count())->toBe(0);
    expect(Notification::where('profile_id', $this->owner->id)->sole()->type->value)->toBe('invitation_rejected');
});

test('an invitation is answered once, and only by the invited profile', function () {
    $id = inviteTestSend($this);

    // The owner cannot answer it for him.
    inviteTestAs($this, $this->ownerToken)->postJson("/api/v1/me/section-invitations/$id/accept")
        ->assertNotFound();

    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/section-invitations/$id/accept")
        ->assertNoContent();
    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/section-invitations/$id/reject")
        ->assertStatus(409)
        ->assertJsonPath('code', 'invitationAnswered');
});

test('the owner sees the waiting invitations and can take one back', function () {
    $id = inviteTestSend($this);

    inviteTestAs($this, $this->ownerToken)->getJson("/api/v1/me/profiles/{$this->owner->id}/sections")
        ->assertOk()
        ->assertJsonPath('data.0.pending_invitations.0.id', $id)
        ->assertJsonPath('data.0.pending_invitations.0.profile.display_name', 'Sami Nagar');

    inviteTestAs($this, $this->ownerToken)->deleteJson("{$this->base}/invitations/$id")
        ->assertNoContent();

    expect(SectionInvitation::count())->toBe(0);
});

test('the owner can take a member out and the member is told', function () {
    SectionMember::create(['section_id' => $this->section->id, 'member_profile_id' => $this->guest->id]);

    inviteTestAs($this, $this->ownerToken)->deleteJson("{$this->base}/members/{$this->guest->id}")
        ->assertNoContent();

    expect(SectionMember::count())->toBe(0);
    expect(Notification::where('profile_id', $this->guest->id)->sole()->type->value)->toBe('removed_from_section');

    // Not a member any more: 404.
    inviteTestAs($this, $this->ownerToken)->deleteJson("{$this->base}/members/{$this->guest->id}")
        ->assertNotFound();
});

test('a member can leave and the owner is told', function () {
    SectionMember::create(['section_id' => $this->section->id, 'member_profile_id' => $this->guest->id]);

    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/sections/{$this->section->id}/leave")
        ->assertNoContent();

    expect(SectionMember::count())->toBe(0);
    expect(Notification::where('profile_id', $this->owner->id)->sole()->type->value)->toBe('member_left');

    // Leaving a section I am not in: 404.
    inviteTestAs($this, $this->guestToken)->postJson("/api/v1/me/sections/{$this->section->id}/leave")
        ->assertNotFound();
});
