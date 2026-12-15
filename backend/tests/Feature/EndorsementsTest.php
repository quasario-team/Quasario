<?php

use App\Enums\EndorsementStatus;
use App\Models\City;
use App\Models\Endorsement;
use App\Models\EndorsementRequest;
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

    // The page that WANTS the endorsement.
    $this->askerUser = User::factory()->create();
    $this->askerToken = $this->askerUser->createToken('this-device')->plainTextToken;
    $this->asker = endorsementTestProfile($this->askerUser, 'Ali Carpenter', active: true);

    // The person who is ASKED to write it.
    $this->endorserUser = User::factory()->create();
    $this->endorserToken = $this->endorserUser->createToken('this-device')->plainTextToken;
    $this->endorser = endorsementTestProfile($this->endorserUser, 'Sami Client', active: true);
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function endorsementTestProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function endorsementTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

// A waiting request with one picture, made directly (R1 tests the API that does this).
function endorsementTestRequest($asker, $endorser): EndorsementRequest
{
    $row = EndorsementRequest::create([
        'requester_profile_id' => $asker->id,
        'endorser_profile_id' => $endorser->id,
        'status' => EndorsementStatus::Pending,
    ]);
    $path = "endorsements/{$row->id}/work.png";
    Storage::disk('public')->put($path, 'picture');
    $row->images()->create(['image_path' => $path]);

    return $row;
}

// An accepted request with its endorsement (= stars on the asker's page).
function endorsementTestEndorse($asker, $endorser, int $rating, string $comment = 'Good work'): Endorsement
{
    $row = endorsementTestRequest($asker, $endorser);
    $row->update(['status' => EndorsementStatus::Accepted, 'responded_at' => now()]);

    return $row->endorsement()->create(['rating' => $rating, 'comment' => $comment]);
}

test('the endorser accepts with stars and a comment and the asker gets a notification', function () {
    $row = endorsementTestRequest($this->asker, $this->endorser);

    endorsementTestAs($this, $this->endorserToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/accept", ['rating' => 4, 'comment' => '  Very good job  '])
        ->assertNoContent();

    expect($row->fresh()->status)->toBe(EndorsementStatus::Accepted);
    $endorsement = Endorsement::sole();
    expect($endorsement->rating)->toBe(4);
    expect($endorsement->comment)->toBe('Very good job');

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->asker->id);
    expect($notification->type->value)->toBe('endorsement_accepted');
    expect($notification->data['actor_name'])->toBe('Sami Client');
    expect($notification->data['rating'])->toBe(4);
});

test('accepting needs 1 to 5 stars and a comment', function () {
    $row = endorsementTestRequest($this->asker, $this->endorser);

    endorsementTestAs($this, $this->endorserToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/accept", ['rating' => 6, 'comment' => '   '])
        ->assertStatus(422)
        ->assertJsonPath('errors.rating.0', 'invalidField')
        ->assertJsonPath('errors.comment.0', 'requiredField');

    expect(Endorsement::count())->toBe(0);
    expect($row->fresh()->status)->toBe(EndorsementStatus::Pending);
});

test('the endorser rejects and the asker gets a notification', function () {
    $row = endorsementTestRequest($this->asker, $this->endorser);

    endorsementTestAs($this, $this->endorserToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/reject")
        ->assertNoContent();

    expect($row->fresh()->status)->toBe(EndorsementStatus::Rejected);
    expect(Endorsement::count())->toBe(0);
    expect(Notification::sole()->type->value)->toBe('endorsement_rejected');
});

test('a request is answered once, and only by the endorser', function () {
    $row = endorsementTestRequest($this->asker, $this->endorser);

    // The asker cannot answer his own request.
    endorsementTestAs($this, $this->askerToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/accept", ['rating' => 5, 'comment' => 'Me'])
        ->assertNotFound();

    endorsementTestAs($this, $this->endorserToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/reject")
        ->assertNoContent();

    // A second answer is refused.
    endorsementTestAs($this, $this->endorserToken)
        ->postJson("/api/v1/me/endorsement-requests/{$row->id}/accept", ['rating' => 5, 'comment' => 'Changed my mind'])
        ->assertStatus(409)
        ->assertJsonPath('code', 'requestAnswered');
});

test('the public page shows the endorsements and the average stars', function () {
    $other = endorsementTestProfile(User::factory()->create(), 'Rami Neighbour', active: true);
    endorsementTestEndorse($this->asker, $this->endorser, 5, 'Excellent');
    endorsementTestEndorse($this->asker, $other, 4, 'Good');

    // An endorsement from a banned account is hidden and not counted.
    $banned = endorsementTestProfile(User::factory()->create(), 'Banned man', active: true);
    endorsementTestEndorse($this->asker, $banned, 1, 'Bad');
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    // A visitor (no token) opens the page.
    $this->getJson("/api/v1/profiles/{$this->asker->id}")
        ->assertOk()
        ->assertJsonPath('data.rating.average', 4.5)
        ->assertJsonPath('data.rating.count', 2)
        ->assertJsonCount(2, 'data.endorsements')
        ->assertJsonPath('data.endorsements.0.endorser.display_name', 'Rami Neighbour') // the newest first
        ->assertJsonPath('data.endorsements.0.rating', 4)
        ->assertJsonPath('data.endorsements.1.comment', 'Excellent')
        ->assertJsonCount(1, 'data.endorsements.1.images');

    // A page without endorsements: no average, zero count.
    $this->getJson("/api/v1/profiles/{$this->endorser->id}")
        ->assertOk()
        ->assertJsonPath('data.rating.average', null)
        ->assertJsonPath('data.rating.count', 0)
        ->assertJsonCount(0, 'data.endorsements');
});

test('anyone can open one endorsement with its pictures', function () {
    $endorsement = endorsementTestEndorse($this->asker, $this->endorser, 5, 'Excellent');

    $this->getJson("/api/v1/endorsements/{$endorsement->id}")
        ->assertOk()
        ->assertJsonPath('data.rating', 5)
        ->assertJsonPath('data.profile_id', $this->asker->id)
        ->assertJsonPath('data.endorser.id', $this->endorser->id)
        ->assertJsonCount(1, 'data.images');

    $this->getJson('/api/v1/endorsements/999999')->assertNotFound();
});

test('the owner of the page deletes an endorsement and the endorser gets a notification', function () {
    $endorsement = endorsementTestEndorse($this->asker, $this->endorser, 2, 'Late');
    $requestId = $endorsement->endorsement_request_id;

    // The endorser cannot delete it (it is not his page).
    endorsementTestAs($this, $this->endorserToken)
        ->deleteJson("/api/v1/me/endorsements/{$endorsement->id}")
        ->assertNotFound();

    endorsementTestAs($this, $this->askerToken)
        ->deleteJson("/api/v1/me/endorsements/{$endorsement->id}")
        ->assertNoContent();

    expect(Endorsement::count())->toBe(0);
    expect(EndorsementRequest::count())->toBe(0);
    Storage::disk('public')->assertMissing("endorsements/{$requestId}/work.png");

    $notification = Notification::sole();
    expect($notification->profile_id)->toBe($this->endorser->id);
    expect($notification->type->value)->toBe('endorsement_deleted');
    expect($notification->data['actor_name'])->toBe('Ali Carpenter');
});

test('the search puts the best stars first and shows them on the cards', function () {
    endorsementTestEndorse($this->asker, $this->endorser, 5);
    endorsementTestEndorse($this->endorser, $this->asker, 3);
    $none = endorsementTestProfile(User::factory()->create(), 'New one', active: true);

    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertJsonPath('data.0.id', $this->asker->id)
        // JSON writes 5.0 as 5, so PHP reads it back as a whole number:
        // we compare the VALUE (5), not the kind of number.
        ->assertJsonPath('data.0.rating_average', fn($average) => $average == 5)
        ->assertJsonPath('data.0.endorsements_count', 1)
        ->assertJsonPath('data.1.id', $this->endorser->id)
        ->assertJsonPath('data.2.id', $none->id)
        ->assertJsonPath('data.2.rating_average', null)
        ->assertJsonPath('data.2.endorsements_count', 0);
});
