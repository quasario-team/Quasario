<?php

use App\Models\Conversation;
use App\Models\Endorsement;
use App\Models\Event;
use App\Models\Profile;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
});

it('fills the site with demo data that the API can show', function () {
    $this->seed(DatabaseSeeder::class);

    expect(User::where('username', 'like', 'demo%')->count())->toBe(13)
        ->and(Profile::count())->toBe(14)
        ->and(Endorsement::count())->toBe(8)
        ->and(Event::count())->toBe(3)
        ->and(Conversation::count())->toBe(1);

    $sara = Profile::where('display_name', 'Sara Design')->first();
    Storage::disk('public')->assertExists($sara->profile_image);

    // A visitor sees 13 providers (the banned one is hidden) and Sara's full page.
    $this->getJson('/api/v1/profiles')->assertOk()->assertJsonPath('meta.total', 13);
    $this->getJson("/api/v1/profiles/{$sara->id}")
        ->assertOk()
        ->assertJsonCount(3, 'data.social_links')
        ->assertJsonCount(3, 'data.gallery')
        ->assertJsonCount(2, 'data.endorsements');
    $this->getJson('/api/v1/events')->assertOk()->assertJsonCount(2, 'data');
    $this->postJson('/api/v1/assistant', ['problem' => 'عندي تسريب مي'])
        ->assertOk()->assertJsonPath('data.providers.0.display_name', 'Ali Plumbing');

    // Sara can sign in with the demo password.
    $this->postJson('/api/v1/auth/login', ['login' => 'demo_sara', 'password' => DemoSeeder::PASSWORD])
        ->assertOk();
});

it('adds nothing the second time', function () {
    $this->seed(DatabaseSeeder::class);
    $this->seed(DemoSeeder::class);

    expect(Profile::count())->toBe(14)->and(User::where('username', 'demo_sara')->count())->toBe(1);
});
