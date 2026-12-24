<?php

use App\Models\City;
use App\Models\Conversation;
use App\Models\ConversationPin;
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

    $this->me = User::factory()->create();
    $this->myProfile = pinTestProfile($this->me, 'Sara', active: true);
    $this->token = $this->me->createToken('this-device')->plainTextToken;
});

function pinTestProfile(User $user, string $name, bool $active = false): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: $active);
}

// A conversation of my profile with a new person, with one message sent at $when.
function pinTestChat(Profile $mine, string $name, string $when): Conversation
{
    $other = pinTestProfile(User::factory()->create(), $name, active: true);
    $conversation = Conversation::create([
        'profile_one_id' => min($mine->id, $other->id),
        'profile_two_id' => max($mine->id, $other->id),
    ]);
    $message = new Message(['body' => "hi from {$name}"]);
    $message->conversation_id = $conversation->id;
    $message->sender_profile_id = $other->id;
    $message->created_at = $when;
    $message->save();
    $conversation->forceFill(['last_message_at' => $when])->save();

    return $conversation;
}

function pinTestAs($test, string $token)
{
    app('auth')->forgetGuards();

    return $test->withToken($token);
}

it('pins a conversation and shows it first in the list', function () {
    $old = pinTestChat($this->myProfile, 'Old', '2026-12-01 10:00:00');
    $new = pinTestChat($this->myProfile, 'New', '2026-12-05 10:00:00');

    pinTestAs($this, $this->token)
        ->putJson("/api/v1/me/conversations/{$old->id}/pin")
        ->assertOk()
        ->assertJsonPath('data.is_pinned', true)
        ->assertJsonPath('data.pinned_count', 1)
        ->assertJsonPath('data.pin_limit', 5);

    pinTestAs($this, $this->token)
        ->getJson('/api/v1/me/conversations')
        ->assertOk()
        ->assertJsonPath('data.0.id', $old->id)
        ->assertJsonPath('data.0.is_pinned', true)
        ->assertJsonPath('data.1.id', $new->id)
        ->assertJsonPath('data.1.is_pinned', false)
        ->assertJsonPath('meta.pinned_count', 1)
        ->assertJsonPath('meta.pin_limit', 5);
});

it('orders the pinned conversations by their newest message', function () {
    $a = pinTestChat($this->myProfile, 'A', '2026-12-01 10:00:00');
    $b = pinTestChat($this->myProfile, 'B', '2026-12-03 10:00:00');
    $c = pinTestChat($this->myProfile, 'C', '2026-12-05 10:00:00');

    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$b->id}/pin")->assertOk();
    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$a->id}/pin")->assertOk();

    $ids = pinTestAs($this, $this->token)->getJson('/api/v1/me/conversations')->json('data.*.id');
    expect($ids)->toBe([$b->id, $a->id, $c->id]);
});

it('unpins a conversation', function () {
    $chat = pinTestChat($this->myProfile, 'Ali', '2026-12-01 10:00:00');
    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$chat->id}/pin")->assertOk();

    pinTestAs($this, $this->token)
        ->deleteJson("/api/v1/me/conversations/{$chat->id}/pin")
        ->assertOk()
        ->assertJsonPath('data.is_pinned', false)
        ->assertJsonPath('data.pinned_count', 0);

    expect(ConversationPin::count())->toBe(0);
    pinTestAs($this, $this->token)
        ->getJson("/api/v1/me/conversations/{$chat->id}")
        ->assertJsonPath('data.is_pinned', false);
});

it('pins the same conversation twice as one pin', function () {
    $chat = pinTestChat($this->myProfile, 'Ali', '2026-12-01 10:00:00');
    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$chat->id}/pin")->assertOk();
    pinTestAs($this, $this->token)
        ->putJson("/api/v1/me/conversations/{$chat->id}/pin")
        ->assertOk()
        ->assertJsonPath('data.pinned_count', 1);

    expect(ConversationPin::count())->toBe(1);
});

it('allows 5 pins and refuses the 6th with pinLimitReached', function () {
    $chats = collect(range(1, 6))
        ->map(fn($n) => pinTestChat($this->myProfile, "P{$n}", "2026-12-0{$n} 10:00:00"));

    foreach ($chats->take(5) as $chat) {
        pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$chat->id}/pin")->assertOk();
    }

    pinTestAs($this, $this->token)
        ->putJson("/api/v1/me/conversations/{$chats[5]->id}/pin")
        ->assertStatus(422)
        ->assertJsonPath('code', 'pinLimitReached');

    expect(ConversationPin::count())->toBe(5);

    // Unpin one: the 6th can be pinned now.
    pinTestAs($this, $this->token)->deleteJson("/api/v1/me/conversations/{$chats[0]->id}/pin")->assertOk();
    pinTestAs($this, $this->token)
        ->putJson("/api/v1/me/conversations/{$chats[5]->id}/pin")
        ->assertOk()
        ->assertJsonPath('data.pinned_count', 5);
});

it('keeps the pins of each profile apart, the other side does not see them', function () {
    $chat = pinTestChat($this->myProfile, 'Ali', '2026-12-01 10:00:00');
    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$chat->id}/pin")->assertOk();

    $otherProfile = Profile::find($chat->profile_one_id === $this->myProfile->id
        ? $chat->profile_two_id : $chat->profile_one_id);
    $otherToken = $otherProfile->user->createToken('x')->plainTextToken;

    pinTestAs($this, $otherToken)
        ->getJson('/api/v1/me/conversations')
        ->assertJsonPath('data.0.is_pinned', false)
        ->assertJsonPath('meta.pinned_count', 0);

    // My second profile has its own (empty) pins.
    $second = pinTestProfile($this->me, 'Sara Shop');
    app(ProfileService::class)->activate($this->me, $second);
    pinTestAs($this, $this->token)
        ->getJson('/api/v1/me/conversations')
        ->assertJsonPath('meta.pinned_count', 0);
});

it('cannot pin a conversation of other people or one without messages', function () {
    $a = pinTestProfile(User::factory()->create(), 'A', active: true);
    $b = pinTestProfile(User::factory()->create(), 'B', active: true);
    $theirs = Conversation::create([
        'profile_one_id' => min($a->id, $b->id),
        'profile_two_id' => max($a->id, $b->id),
    ]);
    $theirs->forceFill(['last_message_at' => now()])->save();

    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$theirs->id}/pin")->assertNotFound();

    $c = pinTestProfile(User::factory()->create(), 'C', active: true);
    $empty = Conversation::create([
        'profile_one_id' => min($this->myProfile->id, $c->id),
        'profile_two_id' => max($this->myProfile->id, $c->id),
    ]);
    pinTestAs($this, $this->token)->putJson("/api/v1/me/conversations/{$empty->id}/pin")->assertNotFound();

    expect(ConversationPin::count())->toBe(0);
});

it('needs a signed-in account to pin', function () {
    $chat = pinTestChat($this->myProfile, 'Ali', '2026-12-01 10:00:00');
    app('auth')->forgetGuards();
    $this->putJson("/api/v1/me/conversations/{$chat->id}/pin")->assertUnauthorized();
});
