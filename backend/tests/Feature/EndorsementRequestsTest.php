<?php

use App\Enums\EndorsementStatus;
use App\Models\City;
use App\Models\EndorsementRequest;
use App\Models\JobTitle;
use App\Models\Notification;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    Storage::fake('public'); // the pictures go to a fake disk, not to the real folder

    // The page that WANTS the endorsement.
    $this->askerUser = User::factory()->create();
    $this->askerToken = $this->askerUser->createToken('this-device')->plainTextToken;
    $this->asker = endorseTestProfile($this->askerUser, 'Ali Carpenter', active: true);

    // The person who is ASKED to write it.
    $this->endorserUser = User::factory()->create();
    $this->endorserToken = $this->endorserUser->createToken('this-device')->plainTextToken;
    $this->endorser = endorseTestProfile($this->endorserUser, 'Sami Client', active: true);

    $this->url = '/api/v1/me/endorsement-requests';
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function endorseTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function endorseTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

function endorseTestPng(string $name = 'work.png'): UploadedFile
{
    // A real 1 x 1 PNG picture (no GD extension needed).
    return UploadedFile::fake()->createWithContent($name, base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
    ));
}

// The asker sends a request with $count pictures and a message to $endorserId.
function endorseTestSend($test, int $endorserId, int $count = 1, ?string $message = 'Please rate my work')
{
    $images = [];
    for ($i = 1; $i <= $count; $i++) {
        $images[] = endorseTestPng("work-$i.png");
    }

    return endorseTestAs($test, $test->askerToken)
        ->post($test->url, [
            'endorser_id' => $endorserId,
            'message' => $message,
            'images' => $images,
        ], ['Accept' => 'application/json']);
}

test('I ask for an endorsement with pictures and the endorser gets a notification', function () {
    $response = endorseTestSend($this, $this->endorser->id, 2, '  I fixed your kitchen, please rate it  ')
        ->assertCreated()
        ->assertJsonPath('data.status', 'pending')
        ->assertJsonPath('data.message', 'I fixed your kitchen, please rate it') // the spaces are cut
        ->assertJsonPath('data.requester.id', $this->asker->id)
        ->assertJsonPath('data.endorser.display_name', 'Sami Client')
        ->assertJsonCount(2, 'data.images');

    // The files are really saved.
    $row = EndorsementRequest::with('images')->sole();
    foreach ($row->images as $image) {
        Storage::disk('public')->assertExists($image->image_path);
    }
    expect($response->json('data.images.0.image'))->toStartWith('/storage/endorsements/');

    // One notification, for the endorser.
    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->endorser->id);
    expect($notification->type->value)->toBe('endorsement_request');
    expect($notification->data['actor_name'])->toBe('Ali Carpenter');
    expect($notification->data['request_id'])->toBe($row->id);
});

test('a request needs 1 to 20 real pictures', function () {
    // No pictures.
    endorseTestAs($this, $this->askerToken)
        ->postJson($this->url, ['endorser_id' => $this->endorser->id, 'message' => 'Hello'])
        ->assertStatus(422)
        ->assertJsonPath('errors.images.0', 'requiredField');

    // 20 pictures: the most we accept.
    endorseTestSend($this, $this->endorser->id, 20)
        ->assertCreated()
        ->assertJsonCount(20, 'data.images');
    EndorsementRequest::query()->delete(); // so the next tries are not "already asked"

    // 21 pictures: too many.
    endorseTestSend($this, $this->endorser->id, 21)
        ->assertStatus(422)
        ->assertJsonPath('errors.images.0', 'invalidField');

    // A text file is not a picture.
    endorseTestAs($this, $this->askerToken)
        ->post($this->url, [
            'endorser_id' => $this->endorser->id,
            'message' => 'Hello',
            'images' => [UploadedFile::fake()->createWithContent('notes.txt', 'hello')],
        ], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors', fn($errors) => isset($errors['images.0']));

    expect(EndorsementRequest::count())->toBe(0);
});

test('a request needs a message of at most 1000 letters', function () {
    // No message, or only spaces.
    endorseTestSend($this, $this->endorser->id, 1, null)
        ->assertStatus(422)
        ->assertJsonPath('errors.message.0', 'requiredField');
    endorseTestSend($this, $this->endorser->id, 1, '    ')
        ->assertStatus(422)
        ->assertJsonPath('errors.message.0', 'requiredField');

    // Too long.
    endorseTestSend($this, $this->endorser->id, 1, str_repeat('a', 1001))
        ->assertStatus(422)
        ->assertJsonPath('errors.message.0', 'invalidField');

    expect(EndorsementRequest::count())->toBe(0);
});

test('I cannot ask myself, a missing profile or a banned one', function () {
    endorseTestSend($this, $this->asker->id)
        ->assertStatus(422)
        ->assertJsonPath('code', 'selfSelection');

    endorseTestSend($this, 999999)
        ->assertNotFound()
        ->assertJsonPath('code', 'profileNotFound');

    $this->endorserUser->forceFill(['status' => User::STATUS_BANNED])->save();
    endorseTestSend($this, $this->endorser->id)
        ->assertNotFound()
        ->assertJsonPath('code', 'profileNotFound');

    expect(EndorsementRequest::count())->toBe(0);
});

test('only one waiting request to the same person, a new one after his answer', function () {
    endorseTestSend($this, $this->endorser->id)->assertCreated();

    endorseTestSend($this, $this->endorser->id)
        ->assertStatus(409)
        ->assertJsonPath('code', 'alreadyRequested');

    // He answered (R2 does this through the API; here we set it directly).
    EndorsementRequest::query()->update(['status' => EndorsementStatus::Rejected]);

    endorseTestSend($this, $this->endorser->id)->assertCreated();
    expect(EndorsementRequest::count())->toBe(2);
});

test('another profile of my own account can endorse me', function () {
    $myShop = endorseTestProfile($this->askerUser, 'Ali Shop');

    endorseTestSend($this, $myShop->id)->assertCreated();
});

test('incoming shows the requests waiting for me, sent shows the ones I asked for', function () {
    endorseTestSend($this, $this->endorser->id)->assertCreated();

    // The endorser: one waiting request.
    endorseTestAs($this, $this->endorserToken)->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.requester.display_name', 'Ali Carpenter')
        ->assertJsonCount(1, 'data.0.images');

    // The asker: nothing incoming, one sent (no answer yet).
    endorseTestAs($this, $this->askerToken)->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(0, 'data');
    endorseTestAs($this, $this->askerToken)->getJson("{$this->url}?box=sent")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.status', 'pending')
        ->assertJsonPath('data.0.endorsement', null);
});

test('only the two profiles of a request can open it', function () {
    $id = endorseTestSend($this, $this->endorser->id)->json('data.id');

    endorseTestAs($this, $this->askerToken)->getJson("{$this->url}/$id")
        ->assertOk()
        ->assertJsonPath('data.id', $id);
    endorseTestAs($this, $this->endorserToken)->getJson("{$this->url}/$id")
        ->assertOk()
        ->assertJsonPath('data.endorser.id', $this->endorser->id);

    // A stranger gets 404.
    $strangerUser = User::factory()->create();
    endorseTestProfile($strangerUser, 'Stranger', active: true);
    $strangerToken = $strangerUser->createToken('this-device')->plainTextToken;
    endorseTestAs($this, $strangerToken)->getJson("{$this->url}/$id")->assertNotFound();
});

test('a guest cannot ask for endorsements', function () {
    $this->getJson($this->url)->assertUnauthorized();
    $this->postJson($this->url, [])->assertUnauthorized();
});
