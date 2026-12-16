<?php

use App\Models\Area;
use App\Models\City;
use App\Models\JobCategory;
use App\Models\Profile;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\AreaSeeder;
use Database\Seeders\CitySeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->damascus = City::create(['name' => 'Damascus']);
    $this->aleppo = City::create(['name' => 'Aleppo']);
    $this->mazzeh = $this->damascus->areas()->create(['name' => 'Mazzeh']);
    $this->malki = $this->damascus->areas()->create(['name' => 'Malki']);
    $this->aziziyeh = $this->aleppo->areas()->create(['name' => 'Aziziyeh']);

    $this->repair = JobCategory::create(['name' => 'Repair']);
    $this->plumber = $this->repair->jobTitles()->create(['name' => 'Plumber']);

    $this->owner = User::factory()->create();
    $this->ownerToken = $this->owner->createToken('this-device')->plainTextToken;
    $this->profile = app(ProfileService::class)->create($this->owner, [
        'display_name' => 'Ali',
        'job_title_id' => $this->plumber->id,
        'city_id' => $this->damascus->id,
    ], active: true);

    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;
});

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function areasAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test->withoutToken();
}

function areaProfile(User $user, string $name, City $city, ?Area $area): Profile
{
    return app(ProfileService::class)->create($user, [
        'display_name' => $name,
        'job_title_id' => \App\Models\JobTitle::first()->id,
        'city_id' => $city->id,
        'area_id' => $area?->id,
    ], active: true);
}

it('lists the areas of one city for everyone, sorted by name', function () {
    $this->getJson("/api/v1/cities/{$this->damascus->id}/areas")
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.name', 'Malki')
        ->assertJsonPath('data.1.name', 'Mazzeh');

    $this->getJson('/api/v1/cities/999999/areas')->assertNotFound();
});

it('adds a profile with an area of its city, and refuses an area of another city', function () {
    $data = [
        'display_name' => 'Second',
        'job_category_id' => $this->repair->id,
        'job_title_id' => $this->plumber->id,
        'city_id' => $this->damascus->id,
    ];

    areasAs($this, $this->ownerToken)->postJson('/api/v1/me/profiles', [...$data, 'area_id' => $this->aziziyeh->id])
        ->assertStatus(422)
        ->assertJsonPath('errors.area_id.0', 'invalidField');

    areasAs($this, $this->ownerToken)->postJson('/api/v1/me/profiles', [...$data, 'area_id' => $this->mazzeh->id])
        ->assertCreated()
        ->assertJsonPath('data.area.name', 'Mazzeh');

    // No area is fine too.
    areasAs($this, $this->ownerToken)->postJson('/api/v1/me/profiles', $data)
        ->assertCreated()
        ->assertJsonPath('data.area', null);
});

it('edits the area: of the current city, of a new city, and clears it when only the city changes', function () {
    $url = "/api/v1/me/profiles/{$this->profile->id}";

    // Aziziyeh is in Aleppo, the profile is in Damascus.
    areasAs($this, $this->ownerToken)->patchJson($url, ['area_id' => $this->aziziyeh->id])
        ->assertStatus(422)
        ->assertJsonPath('errors.area_id.0', 'invalidField');

    areasAs($this, $this->ownerToken)->patchJson($url, ['area_id' => $this->malki->id])
        ->assertOk()
        ->assertJsonPath('data.area.name', 'Malki');

    // New city + an area of it.
    areasAs($this, $this->ownerToken)->patchJson($url, ['city_id' => $this->aleppo->id, 'area_id' => $this->aziziyeh->id])
        ->assertOk()
        ->assertJsonPath('data.city.name', 'Aleppo')
        ->assertJsonPath('data.area.name', 'Aziziyeh');

    // Only the city changes: the old area goes.
    areasAs($this, $this->ownerToken)->patchJson($url, ['city_id' => $this->damascus->id])
        ->assertOk()
        ->assertJsonPath('data.area', null);

    // The area can be removed (null).
    areasAs($this, $this->ownerToken)->patchJson($url, ['area_id' => $this->mazzeh->id])->assertOk();
    areasAs($this, $this->ownerToken)->patchJson($url, ['area_id' => null])
        ->assertOk()
        ->assertJsonPath('data.area', null);
});

it('registers with an area of the chosen city', function () {
    $data = [
        'email' => 'sara@example.com',
        'username' => 'sara_1',
        'phone' => '+963933000111',
        'password' => 'secret123',
        'job_category_id' => $this->repair->id,
        'job_title_id' => $this->plumber->id,
        'city_id' => $this->aleppo->id,
    ];

    areasAs($this, null)->postJson('/api/v1/auth/register', [...$data, 'area_id' => $this->mazzeh->id])
        ->assertStatus(422)
        ->assertJsonPath('errors.area_id.0', 'invalidField');

    areasAs($this, null)->postJson('/api/v1/auth/register', [...$data, 'area_id' => $this->aziziyeh->id])
        ->assertCreated()
        ->assertJsonPath('active_profile.area.name', 'Aziziyeh');
});

it('filters the search by area and shows the area on the card and the page', function () {
    $this->profile->update(['area_id' => $this->mazzeh->id]);
    areaProfile(User::factory()->create(), 'Omar', $this->damascus, $this->malki);
    areaProfile(User::factory()->create(), 'Huda', $this->damascus, null);

    $this->getJson("/api/v1/profiles?city_id={$this->damascus->id}&area_id={$this->mazzeh->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.display_name', 'Ali')
        ->assertJsonPath('data.0.area.name', 'Mazzeh');

    $this->getJson("/api/v1/profiles?city_id={$this->damascus->id}")
        ->assertOk()
        ->assertJsonCount(3, 'data');

    $this->getJson('/api/v1/profiles?area_id=999999')
        ->assertStatus(422)
        ->assertJsonPath('errors.area_id.0', 'invalidField');

    $this->getJson("/api/v1/profiles/{$this->profile->id}")
        ->assertOk()
        ->assertJsonPath('data.area.name', 'Mazzeh')
        ->assertJsonPath('data.city.name', 'Damascus');
});

it('lets the admin add, rename and delete areas, with the same name rules', function () {
    areasAs($this, $this->adminToken)->getJson('/api/v1/admin/lookups')
        ->assertOk()
        // Cities sorted by name: Aleppo, Damascus. Areas sorted by name inside each city.
        ->assertJsonPath('data.cities.0.areas.0.name', 'Aziziyeh')
        ->assertJsonPath('data.cities.1.areas.0.name', 'Malki')
        ->assertJsonPath('data.cities.1.areas.1.profiles_count', 0);

    $id = areasAs($this, $this->adminToken)->postJson("/api/v1/admin/cities/{$this->damascus->id}/areas", ['name' => 'Midan'])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Midan')
        ->assertJsonPath('data.city_id', $this->damascus->id)
        ->json('data.id');

    // Twice in the same city: no. The same name in another city: yes.
    areasAs($this, $this->adminToken)->postJson("/api/v1/admin/cities/{$this->damascus->id}/areas", ['name' => 'Malki'])
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'alreadyUsed');
    areasAs($this, $this->adminToken)->postJson("/api/v1/admin/cities/{$this->aleppo->id}/areas", ['name' => 'Malki'])
        ->assertCreated();

    areasAs($this, $this->adminToken)->patchJson("/api/v1/admin/areas/{$id}", ['name' => 'Malki'])
        ->assertStatus(422)
        ->assertJsonPath('errors.name.0', 'alreadyUsed');
    areasAs($this, $this->adminToken)->patchJson("/api/v1/admin/areas/{$id}", ['name' => 'Al Midan'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Al Midan');

    areasAs($this, $this->adminToken)->deleteJson("/api/v1/admin/areas/{$id}")->assertNoContent();
    expect(Area::find($id))->toBeNull();

    areasAs($this, $this->adminToken)->postJson('/api/v1/admin/cities/999999/areas', ['name' => 'X'])
        ->assertNotFound();
});

it('does not delete an area that a profile uses, and only the admin manages areas', function () {
    $this->profile->update(['area_id' => $this->mazzeh->id]);

    areasAs($this, $this->adminToken)->deleteJson("/api/v1/admin/areas/{$this->mazzeh->id}")
        ->assertStatus(409)
        ->assertJsonPath('code', 'inUse');

    areasAs($this, $this->ownerToken)->postJson("/api/v1/admin/cities/{$this->damascus->id}/areas", ['name' => 'Midan'])
        ->assertForbidden();
    areasAs($this, null)->deleteJson("/api/v1/admin/areas/{$this->malki->id}")
        ->assertUnauthorized();
});

it('seeds the areas of the main cities once, even when run twice', function () {
    $this->seed(CitySeeder::class);
    $this->seed(AreaSeeder::class);
    $count = Area::count();
    $this->seed(AreaSeeder::class);

    $expected = array_sum(array_map('count', AreaSeeder::AREAS));
    // + the 3 areas made in beforeEach (their cities are not in the seeder).
    expect(Area::count())->toBe($count)->and($count)->toBe($expected + 3);
    expect(City::where('name', 'دمشق')->first()->areas()->where('name', 'المزة')->exists())->toBeTrue();
});
