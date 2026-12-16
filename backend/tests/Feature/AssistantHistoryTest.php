<?php

use App\Models\AssistantMessage;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    config(['assistant.ai.key' => null]);
});

function historyTestProfile(User $user, string $name, string $title = 'سبّاك', bool $active = true): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::where('name', $title)->value('id'),
        'city_id' => City::first()->id,
    ], active: $active);
}

test('a visitor gets an answer but nothing is saved', function () {
    historyTestProfile(User::factory()->create(), 'Abu Ahmad');

    $this->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي بالحمام'])
        ->assertOk()
        ->assertJsonPath('data.id', null);

    expect(AssistantMessage::count())->toBe(0);
});

test('the conversation is saved for my active profile and read back', function () {
    $plumber = historyTestProfile(User::factory()->create(), 'Abu Ahmad');
    $me = User::factory()->create();
    historyTestProfile($me, 'Me', 'كهربائي');
    $token = $me->createToken('t')->plainTextToken;

    $this->withToken($token)->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي بالحمام'])
        ->assertOk()
        ->assertJsonPath('data.question', 'عندي تسريب مي بالحمام');

    expect(AssistantMessage::count())->toBe(1);

    $this->withToken($token)->getJson('/api/v1/me/assistant')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.question', 'عندي تسريب مي بالحمام')
        ->assertJsonPath('data.0.providers.0.id', $plumber->id);

    // A banned provider disappears from the saved answer.
    $plumber->user->forceFill(['status' => User::STATUS_BANNED])->save();
    $this->withToken($token)->getJson('/api/v1/me/assistant')
        ->assertJsonCount(0, 'data.0.providers');
});

test('each profile has its own conversation and I can clear mine', function () {
    $me = User::factory()->create();
    $first = historyTestProfile($me, 'First');
    $token = $me->createToken('t')->plainTextToken;
    $this->withToken($token)->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي بالحمام'])->assertOk();

    // My other profile becomes the active one: its conversation is empty.
    $second = historyTestProfile($me, 'Second', 'كهربائي', active: false);
    app(ProfileService::class)->activate($me, $second);
    expect($me->activeProfile()->first()->id)->toBe($second->id);
    $this->withToken($token)->getJson('/api/v1/me/assistant')->assertJsonCount(0, 'data');
    expect(AssistantMessage::where('profile_id', $first->id)->count())->toBe(1);

    $this->withToken($token)->deleteJson('/api/v1/me/assistant')->assertNoContent();
    expect(AssistantMessage::where('profile_id', $first->id)->count())->toBe(1);
});

test('a visitor cannot read a conversation', function () {
    $this->getJson('/api/v1/me/assistant')->assertUnauthorized();
});
