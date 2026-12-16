<?php

use App\Enums\VerificationStatus;
use App\Models\City;
use App\Models\JobTitle;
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
    Storage::fake('local'); // the ID photos go to a fake PRIVATE disk, not to the real folder

    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->profile = verifyTestProfile($this->user, 'Ali Carpenter', active: true);

    $this->url = '/api/v1/me/verification';
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function verifyTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function verifyTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

function verifyTestPng(string $name = 'my-id.png'): UploadedFile
{
    // A real 1 x 1 PNG picture (no GD extension needed).
    return UploadedFile::fake()->createWithContent($name, base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ));
}

// I send the photo of my ID card.
function verifyTestSend($test, ?UploadedFile $file = null)
{
    return verifyTestAs($test, $test->token)
        ->post($test->url, ['id_image' => $file ?? verifyTestPng()], ['Accept' => 'application/json']);
}

test('a new profile is not verified and has no request', function () {
    verifyTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonPath('data.is_verified', false)
        ->assertJsonPath('data.latest_request', null);
});

test('I send my ID photo: it waits for an admin and is saved on the private disk', function () {
    verifyTestSend($this)
        ->assertCreated()
        ->assertJsonPath('data.is_verified', false)
        ->assertJsonPath('data.latest_request.status', 'pending')
        ->assertJsonMissingPath('data.latest_request.id_image'); // the photo path is a secret

    $row = VerificationRequest::sole();
    expect($row->profile_id)->toBe($this->profile->id);
    expect($row->status)->toBe(VerificationStatus::Pending);
    expect($row->id_image)->toStartWith("ids/{$this->profile->id}/");
    Storage::disk('local')->assertExists($row->id_image);

    // GET shows the same state.
    verifyTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonPath('data.latest_request.id', $row->id)
        ->assertJsonPath('data.latest_request.status', 'pending');
});

test('the photo must be a JPG or PNG of at most 20 MB', function () {
    // No photo.
    verifyTestAs($this, $this->token)
        ->postJson($this->url, [])
        ->assertStatus(422)
        ->assertJsonPath('errors.id_image.0', 'requiredField');

    // A text file is not a picture.
    verifyTestSend($this, UploadedFile::fake()->createWithContent('notes.txt', 'hello'))
        ->assertStatus(422)
        ->assertJsonPath('errors.id_image.0', 'invalidField');

    // Bigger than 20 MB (20481 KB).
    verifyTestSend($this, verifyTestPng('big.png')->size(20481))
        ->assertStatus(422)
        ->assertJsonPath('errors.id_image.0', 'invalidField');

    expect(VerificationRequest::count())->toBe(0);
});

test('a second request while the first one waits returns alreadyRequested', function () {
    verifyTestSend($this)->assertCreated();

    verifyTestSend($this)
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyRequested');

    expect(VerificationRequest::count())->toBe(1);
});

test('after a rejection I can send a new request', function () {
    verifyTestSend($this)->assertCreated();
    VerificationRequest::query()->update(['status' => VerificationStatus::Rejected, 'reviewed_at' => now()]);

    verifyTestSend($this)
        ->assertCreated()
        ->assertJsonPath('data.latest_request.status', 'pending'); // the newest one is shown

    expect(VerificationRequest::count())->toBe(2);
});

test('a verified profile cannot ask again', function () {
    $this->profile->forceFill(['is_verified' => true, 'verified_at' => now()])->save();

    verifyTestSend($this)
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyVerified');

    verifyTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertJsonPath('data.is_verified', true);
});

test('the database itself refuses two pending requests for one profile', function () {
    VerificationRequest::create(['profile_id' => $this->profile->id, 'id_image' => 'a.png', 'status' => 'pending']);

    expect(fn() => VerificationRequest::create([
        'profile_id' => $this->profile->id,
        'id_image' => 'b.png',
        'status' => 'pending',
    ]))->toThrow(Illuminate\Database\QueryException::class);

    // An old answered request does not block a new pending one.
    VerificationRequest::query()->update(['status' => 'rejected']);
    VerificationRequest::create(['profile_id' => $this->profile->id, 'id_image' => 'b.png', 'status' => 'pending']);
    expect(VerificationRequest::count())->toBe(2);
});

test('each profile has its own badge: my other profile is not verified', function () {
    verifyTestSend($this)->assertCreated();

    // Switch to my second profile: it has no request.
    $second = verifyTestProfile($this->user, 'Ali Restaurant');
    app(ProfileService::class)->activate($this->user, $second);

    verifyTestAs($this, $this->token)
        ->getJson($this->url)
        ->assertOk()
        ->assertJsonPath('data.latest_request', null);
});

test('a visitor and an admin cannot use it', function () {
    app('auth')->forgetGuards();
    $this->getJson($this->url)->assertStatus(401);

    $admin = User::factory()->admin()->create();
    verifyTestAs($this, $admin->createToken('this-device')->plainTextToken)
        ->getJson($this->url)
        ->assertStatus(403)
        ->assertJsonPath('code', 'adminNotAllowed');
});
