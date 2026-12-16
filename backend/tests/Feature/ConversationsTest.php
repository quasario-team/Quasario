<?php

use App\Models\City;
use App\Models\Conversation;
use App\Models\JobTitle;
use App\Models\Message;
use App\Models\Profile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);

    // Me: one account with an active profile.
    $this->me = User::factory()->create();
    $this->myProfile = chatTestProfile($this->me, 'Sara', active: true);
    $this->token = $this->me->createToken('this-device')->plainTextToken;

    // The person I talk to.
    $this->other = User::factory()->create();
    $this->otherProfile = chatTestProfile($this->other, 'Ali Shop', active: true);
    $this->otherToken = $this->other->createToken('that-device')->plainTextToken;
});

// Helpers for these tests (the names must differ from the helpers of other test files).
function chatTestProfile(User $user, string $name, bool $active = false): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// A conversation written straight into the database (the smaller profile id first).
function chatTestConversation(Profile $a, Profile $b): Conversation
{
    return Conversation::create([
        'profile_one_id' => min($a->id, $b->id),
        'profile_two_id' => max($a->id, $b->id),
    ]);
}

// A message written straight into the database (the "send" endpoint comes in C2).
function chatTestMessage(Conversation $conversation, Profile $from, string $body, string $when): Message
{
    $message = new Message(['body' => $body]);
    $message->conversation_id = $conversation->id;
    $message->sender_profile_id = $from->id;
    $message->created_at = $when;
    $message->save();
    $conversation->forceFill(['last_message_at' => $when])->save();

    return $message;
}

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function chatTestAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('opens one conversation between two profiles, from either side', function () {
    $first = chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $this->otherProfile->id])
        ->assertCreated()
        ->assertJsonPath('data.other.id', $this->otherProfile->id)
        ->assertJsonPath('data.other.display_name', 'Ali Shop')
        ->assertJsonPath('data.last_message', null)
        ->json('data.id');

    // Again from me: the same conversation (200, not a new one).
    chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $this->otherProfile->id])
        ->assertOk()->assertJsonPath('data.id', $first);

    // From the other side: still the same conversation, and "other" is me.
    chatTestAs($this, $this->otherToken)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $this->myProfile->id])
        ->assertOk()
        ->assertJsonPath('data.id', $first)
        ->assertJsonPath('data.other.id', $this->myProfile->id);

    expect(Conversation::count())->toBe(1);
    $row = Conversation::first();
    expect($row->profile_one_id)->toBeLessThan($row->profile_two_id);
});

it('does not open a conversation with my own profiles, a banned account or a missing profile', function () {
    // Another profile of MY account.
    $second = chatTestProfile($this->me, 'Sara Design');
    chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $second->id])
        ->assertStatus(409)->assertJsonPath('code', 'cannotMessageOwnProfile');

    // A banned account: its profile does not exist for the others.
    $this->other->forceFill(['status' => User::STATUS_BANNED])->save();
    chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $this->otherProfile->id])
        ->assertNotFound();

    chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', ['profile_id' => 999999])
        ->assertNotFound();

    chatTestAs($this, $this->token)
        ->postJson('/api/v1/me/conversations', [])
        ->assertStatus(422)->assertJsonPath('errors.profile_id.0', 'requiredField');

    expect(Conversation::count())->toBe(0);
});

it('lists my conversations with messages, the newest first, with the unread count', function () {
    $third = chatTestProfile(User::factory()->create(), 'Omar Cafe', active: true);
    $empty = chatTestProfile(User::factory()->create(), 'Nobody Yet', active: true);

    $withAli = chatTestConversation($this->myProfile, $this->otherProfile);
    $withOmar = chatTestConversation($this->myProfile, $third);
    // Opened, but nothing sent: not in the list.
    chatTestConversation($this->myProfile, $empty);

    chatTestMessage($withAli, $this->otherProfile, 'Hello', '2026-12-01 10:00:00');
    chatTestMessage($withAli, $this->otherProfile, 'Are you there?', '2026-12-01 10:01:00');
    chatTestMessage($withOmar, $this->myProfile, 'Hi Omar', '2026-12-01 11:00:00');

    chatTestAs($this, $this->token)->getJson('/api/v1/me/conversations')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        // Omar first: his conversation has the newest message.
        ->assertJsonPath('data.0.other.display_name', 'Omar Cafe')
        ->assertJsonPath('data.0.last_message.body', 'Hi Omar')
        ->assertJsonPath('data.0.last_message.from_me', true)
        ->assertJsonPath('data.0.unread_count', 0)
        ->assertJsonPath('data.1.other.display_name', 'Ali Shop')
        ->assertJsonPath('data.1.last_message.body', 'Are you there?')
        ->assertJsonPath('data.1.last_message.from_me', false)
        ->assertJsonPath('data.1.unread_count', 2)
        ->assertJsonPath('meta.total', 2);

    // Ali's account is banned: his conversation is hidden (it comes back after unban).
    $this->other->forceFill(['status' => User::STATUS_BANNED])->save();
    chatTestAs($this, $this->token)->getJson('/api/v1/me/conversations')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.other.display_name', 'Omar Cafe');
});

it('gives each profile its own conversations', function () {
    $conversation = chatTestConversation($this->myProfile, $this->otherProfile);
    chatTestMessage($conversation, $this->otherProfile, 'Hello', '2026-12-01 10:00:00');

    chatTestAs($this, $this->token)->getJson("/api/v1/me/conversations/{$conversation->id}")
        ->assertOk()->assertJsonPath('data.other.display_name', 'Ali Shop');

    // I switch to my second profile: the chat of the first profile is not there.
    $second = chatTestProfile($this->me, 'Sara Design');
    app(ProfileService::class)->activate($this->me, $second);
    chatTestAs($this, $this->token)->getJson('/api/v1/me/conversations')
        ->assertOk()->assertJsonCount(0, 'data');
    chatTestAs($this, $this->token)->getJson("/api/v1/me/conversations/{$conversation->id}")
        ->assertNotFound();

    // A stranger cannot open it either.
    $stranger = User::factory()->create();
    chatTestProfile($stranger, 'Stranger', active: true);
    chatTestAs($this, $stranger->createToken('x')->plainTextToken)
        ->getJson("/api/v1/me/conversations/{$conversation->id}")
        ->assertNotFound();
});

it('needs a signed-in account that is not an admin', function () {
    chatTestAs($this, null)->getJson('/api/v1/me/conversations')->assertUnauthorized();

    $admin = User::factory()->admin()->create();
    chatTestAs($this, $admin->createToken('x')->plainTextToken)
        ->postJson('/api/v1/me/conversations', ['profile_id' => $this->otherProfile->id])
        ->assertForbidden()->assertJsonPath('code', 'adminNotAllowed');
});

it('deletes the conversations and messages of a deleted profile', function () {
    $conversation = chatTestConversation($this->myProfile, $this->otherProfile);
    chatTestMessage($conversation, $this->otherProfile, 'Hello', '2026-12-01 10:00:00');

    $this->otherProfile->delete();

    expect(Conversation::count())->toBe(0)
        ->and(Message::count())->toBe(0);
});
