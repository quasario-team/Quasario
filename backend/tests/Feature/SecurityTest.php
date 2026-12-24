<?php

use App\Models\User;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
});

it('sends the safety headers with every API answer', function () {
    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('Referrer-Policy', 'no-referrer');
});

it('stops too many sign ups from the same address', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/register', [])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/register', [])
        ->assertStatus(429)
        ->assertJsonPath('code', 'tooManyRequests');
});

it('keeps a separate limit for each route', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/register/check', [])->assertStatus(422);
    }

    $this->postJson('/api/v1/auth/register', [])->assertStatus(422);
});

it('counts the sign in tries of each username alone', function () {
    User::factory()->create(['username' => 'other_user']);

    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/login', ['login' => 'bad_user', 'password' => 'wrong123'])->assertStatus(401);
    }

    $this->postJson('/api/v1/auth/login', ['login' => 'bad_user', 'password' => 'wrong123'])
        ->assertStatus(429)
        ->assertJsonPath('code', 'tooManyRequests');
    $this->postJson('/api/v1/auth/login', ['login' => 'other_user', 'password' => 'password1'])
        ->assertOk();
});

it('refuses a login token after 30 days', function () {
    $user = User::factory()->create();
    $token = $user->createToken('this-device')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/me')->assertOk();

    $this->travel(31)->days();
    app('auth')->forgetGuards();

    $this->withToken($token)->getJson('/api/v1/me')
        ->assertStatus(401)
        ->assertJsonPath('code', 'unauthenticated');
});
