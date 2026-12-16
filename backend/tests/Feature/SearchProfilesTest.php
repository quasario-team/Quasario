<?php

use App\Http\Controllers\Api\PublicProfileController;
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
    $this->cities = City::orderBy('id')->get();
    $this->titles = JobTitle::orderBy('id')->get();
});

// Helper for these tests (the name must differ from the helpers of other test files).
function searchProfile(string $name, ?City $city = null, ?JobTitle $title = null, ?User $user = null, array $extra = [])
{
    return app(ProfileService::class)->create($user ?? User::factory()->create(), [
        'display_name' => $name,
        'job_title_id' => ($title ?? JobTitle::first())->id,
        'city_id' => ($city ?? City::first())->id,
    ] + $extra);
}

test('without filters a visitor gets all profiles, verified first then newest', function () {
    $old = searchProfile('Old');
    $new = searchProfile('New');
    $verified = searchProfile('Verified');
    Profile::whereKey($verified->id)->update(['is_verified' => true]);

    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('data.0.id', $verified->id)
        ->assertJsonPath('data.1.id', $new->id)
        ->assertJsonPath('data.2.id', $old->id)
        ->assertJsonPath('meta.total', 3);
});

test('profiles of banned accounts are hidden', function () {
    searchProfile('Visible');
    searchProfile('Hidden', user: User::factory()->banned()->create());

    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.display_name', 'Visible');
});

test('filter by city', function () {
    searchProfile('In first city', city: $this->cities[0]);
    $match = searchProfile('In second city', city: $this->cities[1]);

    $this->getJson('/api/v1/profiles?city_id=' . $this->cities[1]->id)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $match->id);
});

test('filter by job field and by job title', function () {
    $firstTitle = $this->titles[0];
    $sameFieldTitle = $this->titles->where('job_category_id', $firstTitle->job_category_id)->skip(1)->first();
    $otherFieldTitle = $this->titles->where('job_category_id', '!=', $firstTitle->job_category_id)->first();

    $a = searchProfile('A', title: $firstTitle);
    $b = searchProfile('B', title: $sameFieldTitle);
    searchProfile('C', title: $otherFieldTitle);

    // The job field gives both titles of that field.
    $this->getJson('/api/v1/profiles?job_category_id=' . $firstTitle->job_category_id)
        ->assertOk()
        ->assertJsonCount(2, 'data');

    // The job title gives only that title.
    $this->getJson('/api/v1/profiles?job_title_id=' . $sameFieldTitle->id)
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', $b->id);

    expect($a->id)->not->toBe($b->id);
});

test('q finds words in the name, the bio and the job title', function () {
    $byName = searchProfile('Sami Kitchens');
    $byBio = searchProfile('Ali', extra: ['bio' => 'I fix kitchens fast']);
    searchProfile('Omar');

    $this->getJson('/api/v1/profiles?q=kitchen')
        ->assertOk()
        ->assertJsonCount(2, 'data');

    $title = $this->titles[0];
    $this->getJson('/api/v1/profiles?q=' . urlencode($title->name))
        ->assertOk()
        ->assertJsonCount(3, 'data'); // all three have the first title

    expect([$byName->id, $byBio->id])->toHaveCount(2);
});

test('the % sign in q is a normal letter, not "anything"', function () {
    searchProfile('Sami');

    $this->getJson('/api/v1/profiles?q=' . urlencode('%'))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('results come 12 per page', function () {
    // 13 profiles need 3 accounts (an account has at most 5 profiles).
    $users = User::factory()->count(3)->create();
    for ($i = 0; $i < 13; $i++) {
        searchProfile("P{$i}", user: $users[$i % 3]);
    }

    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertJsonCount(PublicProfileController::PER_PAGE, 'data')
        ->assertJsonPath('meta.total', 13)
        ->assertJsonPath('meta.last_page', 2);

    $this->getJson('/api/v1/profiles?page=2')
        ->assertOk()
        ->assertJsonCount(1, 'data');
});

test('a card has the short data only', function () {
    searchProfile('Sami', extra: ['bio' => 'Long text']);

    $card = $this->getJson('/api/v1/profiles')->assertOk()->json('data.0');

    expect($card)->toHaveKeys(['id', 'display_name', 'job_title', 'city', 'profile_image', 'is_verified']);
    foreach (['bio', 'user_id', 'is_active', 'social_links', 'gallery'] as $key) {
        expect($card)->not->toHaveKey($key);
    }
});

test('a wrong filter returns invalidField', function () {
    $this->getJson('/api/v1/profiles?city_id=999999&job_title_id=abc')
        ->assertStatus(422)
        ->assertJsonPath('errors.city_id.0', 'invalidField')
        ->assertJsonPath('errors.job_title_id.0', 'invalidField');
});

// Phase 23: the home page asks for one screen of cards (6), and a card has its cover.
test('per_page=6 gives 6 cards a page, and other numbers are refused', function () {
    for ($i = 1; $i <= 7; $i++) {
        searchProfile("Person $i");
    }

    $this->getJson('/api/v1/profiles?per_page=6')
        ->assertOk()
        ->assertJsonCount(6, 'data')
        ->assertJsonPath('meta.last_page', 2);

    $this->getJson('/api/v1/profiles?per_page=50')
        ->assertStatus(422)
        ->assertJsonPath('errors.per_page.0', 'invalidField');
});

test('a card gives its cover picture', function () {
    searchProfile('Sami', extra: ['cover_image' => 'profiles/1/cover.jpg']);

    $this->getJson('/api/v1/profiles')
        ->assertOk()
        ->assertJsonPath('data.0.cover_image', '/storage/profiles/1/cover.jpg');
});

// Phase 26: a random order kept by the seed, for the endless list of the home page.
test('the same seed gives the same random order, and the pages share no card', function () {
    for ($i = 1; $i <= 9; $i++) {
        searchProfile("Person $i");
    }

    $first = $this->getJson('/api/v1/profiles?seed=4242&per_page=6&page=1')->assertOk()->json('data.*.id');
    $again = $this->getJson('/api/v1/profiles?seed=4242&per_page=6&page=1')->assertOk()->json('data.*.id');
    $second = $this->getJson('/api/v1/profiles?seed=4242&per_page=6&page=2')->assertOk()->json('data.*.id');

    expect($again)->toBe($first)
        ->and(array_intersect($first, $second))->toBe([])
        ->and(count($first) + count($second))->toBe(9);
});

test('a seed that is not a positive number is refused', function () {
    $this->getJson('/api/v1/profiles?seed=0')
        ->assertStatus(422)
        ->assertJsonPath('errors.seed.0', 'invalidField');
});
