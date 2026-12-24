<?php

use App\Enums\NotificationType;
use App\Models\City;
use App\Models\DeviceToken;
use App\Models\JobTitle;
use App\Models\User;
use App\Services\NotificationService;
use App\Services\ProfileService;
use App\Services\Push\FirebaseMessaging;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

// Firebase is faked: a cached access token (no key file, no Google) and Http::fake (no network).
beforeEach(function () {
    config([
        'services.firebase.enabled' => true,
        'services.firebase.project_id' => 'quasario-test',
        'services.firebase.credentials' => 'storage/app/private/missing-test-file.json',
    ]);
    Cache::put(FirebaseMessaging::TOKEN_CACHE_KEY, 'fake-access-token', 600);

    $this->seed(LookupSeeder::class);
    $this->user = User::factory()->create();
    $this->token = $this->user->createToken('this-device')->plainTextToken;
    $this->mine = pushTestProfile($this->user, 'Me');
    $this->notify = app(NotificationService::class);
});

function pushTestProfile(User $user, string $name)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
    ], active: true);
}

function pushTestDevice(User $user, string $token, string $locale = 'en'): DeviceToken
{
    return DeviceToken::create([
        'user_id' => $user->id,
        'token' => $token,
        'token_hash' => DeviceToken::hashOf($token),
        'locale' => $locale,
    ]);
}

test('a signed in browser saves its token once, and can remove it', function () {
    $token = str_repeat('a', 160);

    $this->withToken($this->token)->putJson('/api/v1/me/device-token', ['token' => $token, 'locale' => 'ar'])
        ->assertNoContent();
    $this->withToken($this->token)->putJson('/api/v1/me/device-token', ['token' => $token, 'locale' => 'ar'])
        ->assertNoContent();

    expect(DeviceToken::count())->toBe(1);
    expect(DeviceToken::first()->locale)->toBe('ar');
    expect(DeviceToken::first()->user_id)->toBe($this->user->id);

    $this->withToken($this->token)->deleteJson('/api/v1/me/device-token', ['token' => $token])
        ->assertNoContent();
    expect(DeviceToken::count())->toBe(0);
});

test('a token needs sign in and a valid value', function () {
    $this->putJson('/api/v1/me/device-token', ['token' => str_repeat('a', 160)])->assertUnauthorized();
    $this->withToken($this->token)->putJson('/api/v1/me/device-token', ['token' => 'short'])
        ->assertUnprocessable();
});

test('a notification is pushed to every browser of the account in its language', function () {
    Http::fake(['fcm.googleapis.com/*' => Http::response(['name' => 'projects/x/messages/1'])]);
    pushTestDevice($this->user, str_repeat('e', 160), 'en');
    pushTestDevice($this->user, str_repeat('r', 160), 'ar');

    $this->notify->send($this->mine, NotificationType::SectionInvitation, [
        'actor_name' => 'Sami', 'section_name' => 'Team',
    ]);

    Http::assertSentCount(2);
    Http::assertSent(fn($request) => $request->url() === 'https://fcm.googleapis.com/v1/projects/quasario-test/messages:send'
        && $request->hasHeader('Authorization', 'Bearer fake-access-token')
        && $request['message']['data']['body'] === 'Sami invited you to the section "Team".'
        && $request['message']['data']['link'] === '/sections/requests');
    Http::assertSent(fn($request) => $request['message']['data']['body'] === 'دعاك Sami إلى القسم «Team».');
});

test('a device that Firebase does not know any more is deleted', function () {
    Http::fake(['fcm.googleapis.com/*' => Http::response([
        'error' => ['status' => 'NOT_FOUND', 'details' => [['errorCode' => 'UNREGISTERED']]],
    ], 404)]);
    pushTestDevice($this->user, str_repeat('g', 160));

    $this->notify->sendToAccount($this->user, NotificationType::AccountUnbanned);

    expect(DeviceToken::count())->toBe(0);
});

test('a Firebase error does not break the notification', function () {
    Http::fake(['fcm.googleapis.com/*' => Http::response(['error' => ['status' => 'INTERNAL']], 500)]);
    pushTestDevice($this->user, str_repeat('h', 160));

    $notification = $this->notify->send($this->mine, NotificationType::MemberLeft, ['actor_name' => 'Sami']);

    expect($notification->exists)->toBeTrue();
    expect(DeviceToken::count())->toBe(1);
});

test('a banned account gets no push', function () {
    Http::fake();
    pushTestDevice($this->user, str_repeat('b', 160));
    $this->user->forceFill(['status' => User::STATUS_BANNED])->save();

    $this->notify->sendToAccount($this->user, NotificationType::AccountBanned);

    Http::assertNothingSent();
});

test('nothing is pushed when Firebase is off', function () {
    Http::fake();
    config(['services.firebase.enabled' => false]);
    pushTestDevice($this->user, str_repeat('o', 160));

    $this->notify->send($this->mine, NotificationType::MemberLeft, ['actor_name' => 'Sami']);

    Http::assertNothingSent();
});
