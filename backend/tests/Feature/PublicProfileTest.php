<?php

use App\Models\City;
use App\Models\JobTitle;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    $this->owner = User::factory()->create();
    $this->profile = publicProfile($this->owner, 'Sami Builder', active: true);
    $this->url = "/api/v1/profiles/{$this->profile->id}";
});

// Helper for these tests (the name must differ from the helpers of other test files).
function publicProfile(User $user, string $name, bool $active = false)
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => JobTitle::first()->id,
        'city_id' => City::first()->id,
        'bio' => 'I build kitchens.',
    ], active: $active);
}

test('a visitor without login sees the profile with its job and city', function () {
    $this->getJson($this->url)
        ->assertOk()
        ->assertJsonPath('data.id', $this->profile->id)
        ->assertJsonPath('data.display_name', 'Sami Builder')
        ->assertJsonPath('data.bio', 'I build kitchens.')
        ->assertJsonPath('data.job_title.id', JobTitle::first()->id)
        ->assertJsonPath('data.job_title.job_category.id', JobTitle::first()->job_category_id)
        ->assertJsonPath('data.city.id', City::first()->id)
        ->assertJsonPath('data.is_verified', false);
});

test('a profile with nothing extra has empty links, empty gallery and no location', function () {
    $this->getJson($this->url)
        ->assertOk()
        ->assertJsonCount(0, 'data.social_links')
        ->assertJsonCount(0, 'data.gallery')
        ->assertJsonPath('data.location', null);
});

test('links, gallery (newest first) and location are shown', function () {
    $this->profile->socialLinks()->create(['platform' => 'whatsapp', 'url' => 'https://wa.me/963900000000']);
    $this->profile->galleryImages()->create(['image_path' => 'profiles/x/old.png', 'description' => 'Old']);
    $this->profile->galleryImages()->create(['image_path' => 'profiles/x/new.png', 'description' => 'New']);
    $this->profile->location()->create(['latitude' => 33.5138, 'longitude' => 36.2765, 'directions' => 'Near the bakery']);

    $this->getJson($this->url)
        ->assertOk()
        ->assertJsonPath('data.social_links.0.platform', 'whatsapp')
        ->assertJsonPath('data.social_links.0.url', 'https://wa.me/963900000000')
        ->assertJsonPath('data.gallery.0.description', 'New')
        ->assertJsonPath('data.gallery.1.description', 'Old')
        ->assertJsonPath('data.gallery.0.image', '/storage/profiles/x/new.png')
        ->assertJsonPath('data.location.latitude', 33.5138)
        ->assertJsonPath('data.location.directions', 'Near the bakery');
});

test('private data is never shown', function () {
    $data = $this->getJson($this->url)->assertOk()->json('data');

    foreach (['user_id', 'user', 'is_active', 'email', 'phone'] as $key) {
        expect($data)->not->toHaveKey($key);
    }
});

test('a profile that is not active is still visible', function () {
    $second = publicProfile($this->owner, 'Sami Cafe'); // not active

    $this->getJson("/api/v1/profiles/{$second->id}")
        ->assertOk()
        ->assertJsonPath('data.display_name', 'Sami Cafe');
});

test('the profile of a banned account returns notFound', function () {
    $bannedProfile = publicProfile(User::factory()->banned()->create(), 'Hidden', active: true);

    $this->getJson("/api/v1/profiles/{$bannedProfile->id}")
        ->assertNotFound()
        ->assertJsonPath('code', 'notFound');
});

test('a profile that does not exist returns notFound', function () {
    $this->getJson('/api/v1/profiles/999999')
        ->assertNotFound()
        ->assertJsonPath('code', 'notFound');
});
