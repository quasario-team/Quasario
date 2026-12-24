<?php

use App\Models\Event;
use App\Models\PageFile;
use App\Models\Profile;
use App\Models\User;
use Database\Seeders\AreaSeeder;
use Database\Seeders\CitySeeder;
use Database\Seeders\JobCategorySeeder;
use Database\Seeders\JobTitleSeeder;
use Database\Seeders\ShowcaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
    Storage::fake('local');
    $this->seed([CitySeeder::class, AreaSeeder::class, JobCategorySeeder::class, JobTitleSeeder::class]);
});

it('makes 5 complete showcase profiles', function () {
    $this->seed(ShowcaseSeeder::class);

    $profiles = Profile::whereHas('user', fn($user) => $user->where('username', 'like', 'show_%'))
        ->with(['pages.blocks.items', 'pages.folders.files', 'galleryImages', 'socialLinks', 'location', 'sections'])
        ->get();

    expect($profiles)->toHaveCount(5)
        ->and($profiles->where('is_verified', true))->toHaveCount(3)
        ->and(Event::where('status', 'accepted')->whereNotNull('card_image')->count())->toBe(3)
        ->and(PageFile::count())->toBe(10);

    foreach ($profiles as $profile) {
        expect($profile->area_id)->not->toBeNull()
            ->and($profile->bio)->not->toBeEmpty()
            ->and($profile->galleryImages)->toHaveCount(4)
            ->and($profile->socialLinks)->toHaveCount(3)
            ->and($profile->location)->not->toBeNull()
            ->and($profile->sections)->toHaveCount(1)
            ->and($profile->pages)->toHaveCount(2);
        foreach ([$profile->profile_image, $profile->cover_image, $profile->card_image] as $path) {
            Storage::disk('public')->assertExists($path);
        }
        foreach ($profile->pages as $page) {
            Storage::disk('public')->assertExists($page->header_path);
            expect($page->blocks->count())->toBeGreaterThanOrEqual(3);
        }

        // A visitor sees the profile, its pages and its endorsements.
        $this->getJson("/api/v1/profiles/{$profile->id}")
            ->assertOk()
            ->assertJsonCount(4, 'data.gallery')
            ->assertJsonCount(2, 'data.endorsements');
        $this->getJson("/api/v1/profiles/{$profile->id}/pages")->assertOk()->assertJsonCount(2, 'data');
        $this->getJson("/api/v1/pages/{$profile->pages->first()->id}")->assertOk();
    }

    $this->postJson('/api/v1/auth/login', ['login' => 'show_chef', 'password' => ShowcaseSeeder::PASSWORD])->assertOk();
});

it('makes the same 5 profiles again when it runs twice', function () {
    $this->seed(ShowcaseSeeder::class);
    $this->seed(ShowcaseSeeder::class);

    expect(User::where('username', 'like', 'show_%')->count())->toBe(5)
        ->and(Profile::count())->toBe(5)
        ->and(Event::count())->toBe(3);
});
