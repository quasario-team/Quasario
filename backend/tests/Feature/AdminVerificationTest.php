<?php

use App\Enums\VerificationStatus;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\User;
use App\Models\VerificationRequest;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('local'); // the ID photos go to a fake PRIVATE disk

    // The person who asks for the badge.
    $this->user = User::factory()->create();
    $this->userToken = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = app(ProfileService::class)->create($this->user, [
        'display_name' => 'Ali Carpenter',
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);

    // The admin who answers.
    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;

    $this->url = '/api/v1/admin/verification-requests';
});

// Helpers for these tests (the names must differ from the helpers of other test files).
// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function adminVerifyAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

// The user sends his ID photo through the real route; returns the new request row.
function adminVerifySend($test): VerificationRequest
{
    $png = UploadedFile::fake()->createWithContent('my-id.png', base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ));
    adminVerifyAs($test, $test->userToken)
        ->post('/api/v1/me/verification', ['id_image' => $png], ['Accept' => 'application/json'])
        ->assertCreated();

    return VerificationRequest::latest('id')->first();
}

test('the admin sees the waiting requests with the profile and its account', function () {
    $row = adminVerifySend($this);

    adminVerifyAs($this, $this->adminToken)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $row->id)
        ->assertJsonPath('data.0.status', 'pending')
        ->assertJsonPath('data.0.profile.display_name', 'Ali Carpenter')
        ->assertJsonPath('data.0.account.email', $this->user->email)
        ->assertJsonMissingPath('data.0.id_image'); // the path stays a secret

    // The "accepted" list is empty.
    adminVerifyAs($this, $this->adminToken)
        ->getJson($this->url . '?status=accepted')
        ->assertOk()
        ->assertJsonCount(0, 'data');

    // One request.
    adminVerifyAs($this, $this->adminToken)
        ->getJson("{$this->url}/{$row->id}")
        ->assertOk()
        ->assertJsonPath('data.profile.id', $this->profile->id);
});

test('only the admin can open the ID photo', function () {
    $row = adminVerifySend($this);

    adminVerifyAs($this, $this->adminToken)
        ->get("{$this->url}/{$row->id}/image")
        ->assertOk()
        ->assertHeader('Content-Type', 'image/png');

    // The owner himself, or anyone else, cannot.
    adminVerifyAs($this, $this->userToken)
        ->getJson("{$this->url}/{$row->id}/image")
        ->assertStatus(403)
        ->assertJsonPath('code', 'notAdmin');
});

test('accept gives the profile the Trust Mark and notifies it', function () {
    $row = adminVerifySend($this);

    adminVerifyAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$row->id}/accept")
        ->assertOk()
        ->assertJsonPath('data.status', 'accepted')
        ->assertJsonPath('data.reviewer.id', $this->admin->id);

    $row->refresh();
    expect($row->status)->toBe(VerificationStatus::Accepted);
    expect($row->reviewed_by)->toBe($this->admin->id);
    expect($row->reviewed_at)->not->toBeNull();
    expect($this->profile->refresh()->is_verified)->toBeTrue();
    expect($this->profile->verified_at)->not->toBeNull();

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->profile->id);
    expect($notification->type->value)->toBe('verification_accepted');

    // The owner now sees the badge.
    adminVerifyAs($this, $this->userToken)
        ->getJson('/api/v1/me/verification')
        ->assertJsonPath('data.is_verified', true)
        ->assertJsonPath('data.latest_request.status', 'accepted');
});

test('reject leaves the profile without the badge, notifies it, and it can ask again', function () {
    $row = adminVerifySend($this);

    adminVerifyAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$row->id}/reject")
        ->assertOk()
        ->assertJsonPath('data.status', 'rejected');

    expect($this->profile->refresh()->is_verified)->toBeFalse();
    expect(Notification::sole()->type->value)->toBe('verification_rejected');

    // A new request is allowed after a "no".
    adminVerifySend($this);
    expect(VerificationRequest::count())->toBe(2);
});

test('an answered request cannot be answered again', function () {
    $row = adminVerifySend($this);
    adminVerifyAs($this, $this->adminToken)->postJson("{$this->url}/{$row->id}/accept")->assertOk();

    adminVerifyAs($this, $this->adminToken)
        ->postJson("{$this->url}/{$row->id}/reject")
        ->assertStatus(409)
        ->assertJsonPath('code', 'requestAnswered');

    expect($this->profile->refresh()->is_verified)->toBeTrue();
    expect(Notification::count())->toBe(1);
});

test('a normal user cannot use the admin routes and a missing request is 404', function () {
    $row = adminVerifySend($this);

    adminVerifyAs($this, $this->userToken)
        ->getJson($this->url)
        ->assertStatus(403)
        ->assertJsonPath('code', 'notAdmin');
    adminVerifyAs($this, $this->userToken)
        ->postJson("{$this->url}/{$row->id}/accept")
        ->assertStatus(403);
    expect($this->profile->refresh()->is_verified)->toBeFalse();

    adminVerifyAs($this, $this->adminToken)
        ->postJson("{$this->url}/999999/accept")
        ->assertStatus(404);
});
