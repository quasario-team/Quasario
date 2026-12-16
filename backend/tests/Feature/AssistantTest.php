<?php

use App\Http\Controllers\Api\AssistantController;
use App\Models\City;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    config(['assistant.ai.key' => null]);
});

function assistantTestProfile(string $name, string $title, ?array $place = null, string $city = 'دمشق'): Profile
{
    $profile = app(ProfileService::class)->create(User::factory()->create(), [
        'display_name' => $name,
        'job_title_id' => JobTitle::where('name', $title)->value('id'),
        'city_id' => City::where('name', $city)->value('id'),
    ], active: true);

    if ($place) {
        $profile->location()->create(['latitude' => $place[0], 'longitude' => $place[1]]);
    }

    return $profile;
}

it('suggests the right service providers to a visitor', function () {
    assistantTestProfile('Abu Ahmad', 'سبّاك');
    assistantTestProfile('Light Man', 'كهربائي');
    $banned = assistantTestProfile('Banned Plumber', 'سبّاك');
    $banned->user->forceFill(['status' => User::STATUS_BANNED])->save();

    $this->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي بالحمام'])
        ->assertOk()
        ->assertJsonPath('data.provider', 'keywords')
        ->assertJsonPath('data.job_titles.0.name', 'سبّاك')
        ->assertJsonPath('data.reply', 'تحتاج إلى: سبّاك. هؤلاء مقدّمو خدمة يمكنهم مساعدتك.')
        ->assertJsonPath('data.scope', 'anywhere')
        ->assertJsonCount(1, 'data.providers')
        ->assertJsonPath('data.providers.0.display_name', 'Abu Ahmad')
        ->assertJsonPath('data.providers.0.distance_km', null);
});

it('puts the nearest first when the visitor gives his place', function () {
    assistantTestProfile('No Place', 'كهربائي');
    assistantTestProfile('Far Away', 'كهربائي', [36.2021, 37.1343]);  // Aleppo
    assistantTestProfile('Very Near', 'كهربائي', [33.5150, 36.2770]); // Damascus

    $answer = $this->postJson('/api/v1/assistant', [
        'problem' => 'my socket is broken',
        'latitude' => 33.5138,
        'longitude' => 36.2765,
    ])->assertOk();

    expect(collect($answer->json('data.providers'))->pluck('display_name')->all())
        ->toBe(['Very Near', 'Far Away', 'No Place'])
        ->and($answer->json('data.providers.0.distance_km'))->toBeLessThan(1)
        ->and($answer->json('data.providers.1.distance_km'))->toBeGreaterThan(250);
});

it('answers kindly when nothing fits', function () {
    $this->postJson('/api/v1/assistant', ['problem' => 'hello there'])
        ->assertOk()
        ->assertJsonPath('data.job_titles', [])
        ->assertJsonPath('data.providers', [])
        ->assertJsonPath('data.reply', AssistantController::ONLY_SERVICES_EN);

    $this->postJson('/api/v1/assistant', ['problem' => 'I need a new logo'])
        ->assertOk()
        ->assertJsonPath('data.providers', [])
        ->assertJsonPath('data.reply', 'You need: مصمّم جرافيك. There is no service provider for it yet.');
});

it('answers an Arabic question in Arabic', function () {
    $this->postJson('/api/v1/assistant', ['problem' => 'مرحبا'])
        ->assertOk()
        ->assertJsonPath('data.reply', AssistantController::ONLY_SERVICES_AR);

    $this->postJson('/api/v1/assistant', ['problem' => 'بدي شعار لمحلي'])
        ->assertOk()
        ->assertJsonPath('data.scope', 'none')
        ->assertJsonPath('data.reply', 'تحتاج إلى: مصمّم جرافيك. فهمت طلبك، لكن لا يوجد مقدّم لهذه الخدمة على الموقع بعد.');
});

it('puts the providers of the named city first, else says they are in other cities', function () {
    assistantTestProfile('Damascus Plumber', 'سبّاك');
    assistantTestProfile('Aleppo Plumber', 'سبّاك', null, 'حلب');

    $this->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي بحلب'])
        ->assertOk()
        ->assertJsonPath('data.city.name', 'حلب')
        ->assertJsonPath('data.scope', 'city')
        ->assertJsonCount(1, 'data.providers')
        ->assertJsonPath('data.providers.0.display_name', 'Aleppo Plumber')
        ->assertJsonPath('data.reply', 'تحتاج إلى: سبّاك. هؤلاء مقدّمو خدمة في حلب يمكنهم مساعدتك.');

    $this->postJson('/api/v1/assistant', ['problem' => 'a leak in my kitchen in Homs'])
        ->assertOk()
        ->assertJsonPath('data.city.name', 'حمص')
        ->assertJsonPath('data.scope', 'other_cities')
        ->assertJsonCount(2, 'data.providers');
});

it('suggests the related job titles of the same field when nobody has the title', function () {
    assistantTestProfile('Light Man', 'كهربائي');

    $this->postJson('/api/v1/assistant', ['problem' => 'my kitchen tap is leaking'])
        ->assertOk()
        ->assertJsonPath('data.job_titles.0.name', 'سبّاك')
        ->assertJsonPath('data.scope', 'related')
        ->assertJsonPath('data.providers.0.display_name', 'Light Man');
});

it('refuses an empty or too long problem and half a place', function () {
    $this->postJson('/api/v1/assistant', ['problem' => '   '])
        ->assertStatus(422)->assertJsonPath('errors.problem.0', 'requiredField');

    $this->postJson('/api/v1/assistant', ['problem' => str_repeat('a', 1001)])
        ->assertStatus(422)->assertJsonPath('errors.problem.0', 'invalidField');

    $this->postJson('/api/v1/assistant', ['problem' => 'leak', 'latitude' => 33.5])
        ->assertStatus(422)->assertJsonPath('errors.longitude.0', 'requiredField');

    $this->postJson('/api/v1/assistant', ['problem' => 'leak', 'latitude' => 120, 'longitude' => 36])
        ->assertStatus(422)->assertJsonPath('errors.latitude.0', 'invalidField');
});

it('says it only helps with services for small talk and other topics', function () {
    Http::fake(); // a greeting never reaches the AI

    foreach (['كيفك؟', 'مرحبا كيف حالك', 'شكراً كتير'] as $problem) {
        $this->postJson('/api/v1/assistant', ['problem' => $problem])
            ->assertOk()
            ->assertJsonPath('data.job_titles', [])
            ->assertJsonPath('data.reply', AssistantController::ONLY_SERVICES_AR);
    }
    Http::assertNothingSent();

    foreach (["what's the weather today", 'who won the match'] as $problem) {
        $this->postJson('/api/v1/assistant', ['problem' => $problem])
            ->assertOk()
            ->assertJsonPath('data.job_titles', [])
            ->assertJsonPath('data.reply', AssistantController::ONLY_SERVICES_EN);
    }
});

it('keeps the answer empty when the AI says the message is about another topic', function () {
    config(['assistant.ai.key' => 'test-key']);
    Http::fake(['*' => Http::response(['choices' => [['message' => [
        'role' => 'assistant',
        'content' => '{"titles": [], "off_topic": true}',
    ]]]])]);

    $this->postJson('/api/v1/assistant', ['problem' => 'who won the football match yesterday'])
        ->assertOk()
        ->assertJsonPath('data.job_titles', [])
        ->assertJsonPath('data.reply', AssistantController::ONLY_SERVICES_EN);
});
