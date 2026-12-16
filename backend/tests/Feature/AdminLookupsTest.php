<?php

use App\Enums\EventStatus;
use App\Models\City;
use App\Models\Event;
use App\Models\JobCategory;
use App\Models\JobTitle;
use App\Models\User;
use App\Services\ProfileService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    // Phase 17: a new job field gets a made picture; keep it out of the real storage folder.
    Storage::fake('public');

    // Our own small lists (not the seeder), so the numbers in the tests are clear.
    $this->damascus = City::create(['name' => 'Damascus']);
    $this->aleppo = City::create(['name' => 'Aleppo']);
    $this->homes = City::create(['name' => 'Homs']);
    $this->repair = JobCategory::create(['name' => 'Repair']);
    $this->teaching = JobCategory::create(['name' => 'Teaching']);
    $this->plumber = $this->repair->jobTitles()->create(['name' => 'Plumber']);
    $this->carpenter = $this->repair->jobTitles()->create(['name' => 'Carpenter']);

    // One profile: Damascus + Plumber.
    $this->owner = User::factory()->create();
    $this->profile = app(ProfileService::class)->create($this->owner, [
        'display_name' => 'Ali',
        'job_title_id' => $this->plumber->id,
        'city_id' => $this->damascus->id,
    ], active: true);

    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;
});

// Laravel keeps the user of the PREVIOUS request in memory during one test: forget him first.
function adminLookupsAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('lists the cities and the job fields with how many use them', function () {
    adminLookupsAs($this, $this->adminToken)->getJson('/api/v1/admin/lookups')
        ->assertOk()
        // Sorted by name: Aleppo, Damascus, Homs.
        ->assertJsonPath('data.cities.0.name', 'Aleppo')
        ->assertJsonPath('data.cities.1.name', 'Damascus')
        ->assertJsonPath('data.cities.1.profiles_count', 1)
        ->assertJsonPath('data.cities.1.events_count', 0)
        ->assertJsonPath('data.job_categories.0.name', 'Repair')
        ->assertJsonPath('data.job_categories.0.job_titles.0.name', 'Carpenter')
        ->assertJsonPath('data.job_categories.0.job_titles.1.name', 'Plumber')
        ->assertJsonPath('data.job_categories.0.job_titles.1.profiles_count', 1)
        ->assertJsonCount(0, 'data.job_categories.1.job_titles');
});

it('adds and renames a city; two cities cannot have the same name', function () {
    adminLookupsAs($this, $this->adminToken)->postJson('/api/v1/admin/cities', ['name' => 'Latakia'])
        ->assertCreated()->assertJsonPath('data.name', 'Latakia')->assertJsonPath('data.profiles_count', 0);

    adminLookupsAs($this, $this->adminToken)->postJson('/api/v1/admin/cities', ['name' => 'Aleppo'])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'alreadyUsed');
    adminLookupsAs($this, $this->adminToken)->postJson('/api/v1/admin/cities', ['name' => ''])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'requiredField');

    // Rename: keeping its own name is fine, taking another city's name is not.
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/cities/{$this->homes->id}", ['name' => 'Homs'])
        ->assertOk();
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/cities/{$this->homes->id}", ['name' => 'Hama'])
        ->assertOk()->assertJsonPath('data.name', 'Hama');
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/cities/{$this->homes->id}", ['name' => 'Aleppo'])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'alreadyUsed');

    expect(City::count())->toBe(4);
});

it('deletes a free city, but not a city that profiles or events use', function () {
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/cities/{$this->homes->id}")
        ->assertNoContent();
    expect(City::find($this->homes->id))->toBeNull();

    // Damascus: used by the profile.
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/cities/{$this->damascus->id}")
        ->assertStatus(409)->assertJsonPath('code', 'inUse');

    // Aleppo: used by an event only.
    $event = new Event([
        'name' => 'Fair',
        'description' => 'A fair',
        'start_date' => now()->toDateString(),
        'end_date' => now()->toDateString(),
        'latitude' => 36.2,
        'longitude' => 37.1,
    ]);
    $event->profile_id = $this->profile->id;
    $event->city_id = $this->aleppo->id;
    $event->status = EventStatus::Pending;
    $event->save();
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/cities/{$this->aleppo->id}")
        ->assertStatus(409)->assertJsonPath('code', 'inUse');

    adminLookupsAs($this, $this->adminToken)->deleteJson('/api/v1/admin/cities/99999')->assertNotFound();
});

it('adds, renames and deletes a job field', function () {
    $id = adminLookupsAs($this, $this->adminToken)->postJson('/api/v1/admin/job-categories', ['name' => 'Design'])
        ->assertCreated()->assertJsonPath('data.job_titles', [])->json('data.id');

    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/job-categories/{$id}", ['name' => 'Teaching'])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'alreadyUsed');
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/job-categories/{$id}", ['name' => 'Graphic design'])
        ->assertOk()->assertJsonPath('data.name', 'Graphic design');

    // A field with titles cannot go; an empty one can.
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/job-categories/{$this->repair->id}")
        ->assertStatus(409)->assertJsonPath('code', 'hasJobTitles');
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/job-categories/{$id}")
        ->assertNoContent();

    expect(JobCategory::find($id))->toBeNull();
});

it('adds job titles: the same name once per field', function () {
    adminLookupsAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/job-categories/{$this->repair->id}/job-titles", ['name' => 'Electrician'])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Electrician')
        ->assertJsonPath('data.job_category_id', $this->repair->id);

    // "Plumber" is already in Repair, but may be added to Teaching.
    adminLookupsAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/job-categories/{$this->repair->id}/job-titles", ['name' => 'Plumber'])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'alreadyUsed');
    adminLookupsAs($this, $this->adminToken)
        ->postJson("/api/v1/admin/job-categories/{$this->teaching->id}/job-titles", ['name' => 'Plumber'])
        ->assertCreated();

    adminLookupsAs($this, $this->adminToken)
        ->postJson('/api/v1/admin/job-categories/99999/job-titles', ['name' => 'Cook'])
        ->assertNotFound();

    expect(JobTitle::count())->toBe(4);
});

it('renames a job title and deletes it only when no profile uses it', function () {
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/job-titles/{$this->carpenter->id}", ['name' => 'Plumber'])
        ->assertStatus(422)->assertJsonPath('errors.name.0', 'alreadyUsed');
    adminLookupsAs($this, $this->adminToken)->patchJson("/api/v1/admin/job-titles/{$this->carpenter->id}", ['name' => 'Wood worker'])
        ->assertOk()->assertJsonPath('data.name', 'Wood worker');

    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/job-titles/{$this->plumber->id}")
        ->assertStatus(409)->assertJsonPath('code', 'inUse');
    adminLookupsAs($this, $this->adminToken)->deleteJson("/api/v1/admin/job-titles/{$this->carpenter->id}")
        ->assertNoContent();

    expect(JobTitle::find($this->carpenter->id))->toBeNull()
        ->and(JobTitle::find($this->plumber->id))->not->toBeNull();
});

it('shows the new names on the sign-up lists', function () {
    adminLookupsAs($this, $this->adminToken)->postJson('/api/v1/admin/cities', ['name' => 'Tartus'])->assertCreated();

    adminLookupsAs($this, null)->getJson('/api/v1/lookups/registration')
        ->assertOk()->assertJsonFragment(['name' => 'Tartus']);
});

it('is only for admins', function () {
    $userToken = $this->owner->createToken('x')->plainTextToken;

    adminLookupsAs($this, null)->getJson('/api/v1/admin/lookups')->assertUnauthorized();
    adminLookupsAs($this, $userToken)->getJson('/api/v1/admin/lookups')
        ->assertForbidden()->assertJsonPath('code', 'notAdmin');
    adminLookupsAs($this, $userToken)->postJson('/api/v1/admin/cities', ['name' => 'Idlib'])->assertForbidden();
    adminLookupsAs($this, $userToken)->deleteJson("/api/v1/admin/cities/{$this->homes->id}")->assertForbidden();

    expect(City::count())->toBe(3);
});

// ---------- phase 28: the English name ----------

it('saves the English name of a city, an area, a job field and a job title', function () {
    $as = fn() => adminLookupsAs($this, $this->adminToken);

    $cityId = $as()->postJson('/api/v1/admin/cities', ['name' => 'طرطوس', 'name_en' => 'Tartus'])
        ->assertCreated()->assertJsonPath('data.name_en', 'Tartus')->assertJsonPath('data.name_ar', 'طرطوس')
        ->json('data.id');
    $as()->postJson("/api/v1/admin/cities/{$cityId}/areas", ['name' => 'الكورنيش', 'name_en' => 'Corniche'])
        ->assertCreated()->assertJsonPath('data.name_en', 'Corniche');
    $fieldId = $as()->postJson('/api/v1/admin/job-categories', ['name' => 'مطاعم', 'name_en' => 'Restaurants'])
        ->assertCreated()->assertJsonPath('data.name_en', 'Restaurants')->json('data.id');
    $as()->postJson("/api/v1/admin/job-categories/{$fieldId}/job-titles", ['name' => 'شيف', 'name_en' => 'Chef'])
        ->assertCreated()->assertJsonPath('data.name_en', 'Chef');

    // Rename both names; an empty English name = no English name.
    $as()->patchJson("/api/v1/admin/cities/{$cityId}", ['name' => 'طرطوس', 'name_en' => 'Tartous'])
        ->assertOk()->assertJsonPath('data.name_en', 'Tartous');
    $as()->patchJson("/api/v1/admin/job-titles/{$this->plumber->id}", ['name' => 'Plumber', 'name_en' => ''])
        ->assertOk()->assertJsonPath('data.name_en', null);

    // A rename with the Arabic name only keeps the English one.
    $as()->patchJson("/api/v1/admin/cities/{$cityId}", ['name' => 'مدينة طرطوس'])->assertOk();
    expect(City::find($cityId)->name_en)->toBe('Tartous');
});

it('refuses an English name that is too long', function () {
    adminLookupsAs($this, $this->adminToken)
        ->postJson('/api/v1/admin/cities', ['name' => 'إدلب', 'name_en' => str_repeat('a', 101)])
        ->assertUnprocessable()->assertJsonStructure(['errors' => ['name_en']]);
});

it('gives everyone the English names of the lists', function () {
    $this->damascus->update(['name_en' => 'Damascus City']);
    $this->plumber->update(['name_en' => 'Plumber EN']);

    adminLookupsAs($this, null)->getJson('/api/v1/lookups/names')
        ->assertOk()
        ->assertJsonPath('data.Damascus', 'Damascus City')
        ->assertJsonPath('data.Plumber', 'Plumber EN')
        ->assertJsonMissingPath('data.Aleppo');
});
