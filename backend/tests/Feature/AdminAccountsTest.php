<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);

    // A normal account with one profile.
    $this->user = User::factory()->create(['username' => 'alicarpenter', 'email' => 'ali@example.com']);
    $this->userToken = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = adminAccountsProfile($this->user, 'Ali Carpenter', active: true);

    // The admin.
    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;

    $this->url = '/api/v1/admin/accounts';
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function adminAccountsProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function adminAccountsAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

test('the admin lists the normal accounts (never the admins), the newest first', function () {
    $other = User::factory()->create(['username' => 'sara_teacher']);

    adminAccountsAs($this, $this->adminToken)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $other->id)
        ->assertJsonPath('data.1.username', 'alicarpenter')
        ->assertJsonPath('data.1.profiles_count', 1)
        ->assertJsonPath('meta.total', 2)
        ->assertJsonMissingPath('data.0.password');
});

test('the search looks in the username, the email and the profile names', function () {
    User::factory()->create(['username' => 'sara_teacher', 'email' => 'sara@example.com']);

    foreach (['alicarp', 'ali@example', 'Carpenter'] as $words) {
        adminAccountsAs($this, $this->adminToken)
            ->getJson($this->url . '?q=' . urlencode($words))
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->user->id);
    }

    // "%" is a real letter here, not "anything".
    adminAccountsAs($this, $this->adminToken)
        ->getJson($this->url . '?q=' . urlencode('%'))
        ->assertJsonCount(0, 'data');
});

test('one account shows its profiles; an admin account is 404', function () {
    adminAccountsProfile($this->user, 'Ali Restaurant');

    adminAccountsAs($this, $this->adminToken)
        ->getJson("{$this->url}/{$this->user->id}")
        ->assertOk()
        ->assertJsonPath('data.email', 'ali@example.com')
        ->assertJsonCount(2, 'data.profiles')
        ->assertJsonPath('data.profiles.0.display_name', 'Ali Carpenter');

    adminAccountsAs($this, $this->adminToken)
        ->getJson("{$this->url}/{$this->admin->id}")
        ->assertStatus(404);
});

test('ban signs the account out everywhere, blocks it, and shows it in the banned list', function () {
    adminAccountsAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$this->user->id}/ban")
        ->assertOk()
        ->assertJsonPath('data.status', 'banned');

    expect($this->user->refresh()->isBanned())->toBeTrue();
    expect($this->user->tokens()->count())->toBe(0);
    expect(Notification::sole()->type->value)->toBe('account_banned');

    // The old token does not work any more.
    adminAccountsAs($this, $this->userToken)->getJson('/api/v1/me')->assertStatus(401);

    // The banned tab.
    adminAccountsAs($this, $this->adminToken)
        ->getJson($this->url . '?status=banned')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $this->user->id);
    adminAccountsAs($this, $this->adminToken)
        ->getJson($this->url . '?status=active')
        ->assertJsonCount(0, 'data');

    // Banned twice = 409.
    adminAccountsAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$this->user->id}/ban")
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyBanned');
});

test('unban lets the account sign in again', function () {
    $this->user->forceFill(['status' => User::STATUS_BANNED])->save();

    adminAccountsAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$this->user->id}/unban")
        ->assertOk()
        ->assertJsonPath('data.status', 'active');
    expect(Notification::sole()->type->value)->toBe('account_unbanned');

    app('auth')->forgetGuards();
    $this->postJson('/api/v1/auth/login', ['login' => 'alicarpenter', 'password' => 'password1'])
        ->assertOk();

    // Not banned = 409.
    adminAccountsAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$this->user->id}/unban")
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyActive');
});

test('the admin takes the Trust Mark from ONE profile and it is notified', function () {
    $second = adminAccountsProfile($this->user, 'Ali Restaurant');
    $this->profile->forceFill(['is_verified' => true, 'verified_at' => now()])->save();
    $second->forceFill(['is_verified' => true, 'verified_at' => now()])->save();

    adminAccountsAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/profiles/{$this->profile->id}/revoke-trust-mark")
        ->assertOk()
        ->assertJsonPath('data.is_verified', false);

    expect($this->profile->refresh()->is_verified)->toBeFalse();
    expect($this->profile->verified_at)->toBeNull();
    expect($second->refresh()->is_verified)->toBeTrue(); // the other profile keeps it

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->profile->id);
    expect($notification->type->value)->toBe('trust_mark_revoked');

    // No Trust Mark any more = 409.
    adminAccountsAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/profiles/{$this->profile->id}/revoke-trust-mark")
        ->assertStatus(409)
        ->assertJsonPath('code', 'noTrustMark');
});

test('a normal user cannot use the admin account routes', function () {
    adminAccountsAs($this, $this->userToken)
        ->getJson($this->url)
        ->assertStatus(403)
        ->assertJsonPath('code', 'notAdmin');

    $other = User::factory()->create();
    adminAccountsAs($this, $this->userToken)
        ->postJson("{$this->url}/{$other->id}/ban")
        ->assertStatus(403);
    expect($other->refresh()->isBanned())->toBeFalse();
});

test('the admin cannot ban an admin account', function () {
    $otherAdmin = User::factory()->admin()->create();

    adminAccountsAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$otherAdmin->id}/ban")
        ->assertStatus(404);
    expect($otherAdmin->refresh()->isBanned())->toBeFalse();
});
