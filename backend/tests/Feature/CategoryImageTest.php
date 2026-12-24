<?php

use App\Models\City;
use App\Models\JobCategory;
use App\Models\User;
use App\Services\ProfileService;
use Database\Seeders\CategoryImageSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');

    $this->city = City::create(['name' => 'Damascus']);
    $this->coding = JobCategory::create(['name' => 'تصميم وبرمجة']);
    $this->teaching = JobCategory::create(['name' => 'تعليم']);
    $this->webTitle = $this->coding->jobTitles()->create(['name' => 'مطوّر مواقع']);

    $this->profile = app(ProfileService::class)->create(User::factory()->create(), [
        'display_name' => 'Rami',
        'job_title_id' => $this->webTitle->id,
        'city_id' => $this->city->id,
    ], active: true);

    $this->admin = User::factory()->admin()->create();
    $this->adminToken = $this->admin->createToken('this-device')->plainTextToken;
});

function categoryImageAs($test, ?string $token)
{
    app('auth')->forgetGuards();

    return $token ? $test->withToken($token) : $test;
}

it('makes a different default picture for every job field', function () {
    $this->seed(CategoryImageSeeder::class);

    $coding = $this->coding->fresh();
    $teaching = $this->teaching->fresh();
    expect($coding->default_image)->toBe("categories/{$coding->id}.svg")
        ->and($teaching->default_image)->toBe("categories/{$teaching->id}.svg");

    $codingSvg = Storage::disk('public')->get($coding->default_image);
    expect($codingSvg)->toContain('💻')
        ->and(Storage::disk('public')->get($teaching->default_image))->toContain('📚');

    // A second run changes nothing.
    $this->seed(CategoryImageSeeder::class);
    expect(Storage::disk('public')->get($coding->default_image))->toBe($codingSvg);
});

it('shows the picture of the job field until the profile has its own', function () {
    $this->seed(CategoryImageSeeder::class);
    $default = "/storage/categories/{$this->coding->id}.svg";

    $this->getJson('/api/v1/profiles')->assertOk()
        ->assertJsonPath('data.0.profile_image', null)
        ->assertJsonPath('data.0.display_image', $default);
    $this->getJson("/api/v1/profiles/{$this->profile->id}")->assertOk()
        ->assertJsonPath('data.display_image', $default);

    $this->profile->forceFill(['profile_image' => 'profiles/1/me.png'])->save();

    $this->getJson('/api/v1/profiles')->assertOk()
        ->assertJsonPath('data.0.display_image', '/storage/profiles/1/me.png');
});

it('lets the admin upload a picture for a field and go back to the made one', function () {
    $this->seed(CategoryImageSeeder::class);
    $file = UploadedFile::fake()->create('field.png', 50, 'image/png');

    $path = categoryImageAs($this, $this->adminToken)
        ->post("/api/v1/admin/job-categories/{$this->coding->id}/image", ['image' => $file], ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.has_own_image', true)
        ->json('data.default_image');
    Storage::disk('public')->assertExists(substr($path, strlen('/storage/')));

    // Renaming the field keeps the uploaded picture.
    categoryImageAs($this, $this->adminToken)
        ->patchJson("/api/v1/admin/job-categories/{$this->coding->id}", ['name' => 'برمجة'])
        ->assertOk()->assertJsonPath('data.default_image', $path);

    categoryImageAs($this, $this->adminToken)
        ->deleteJson("/api/v1/admin/job-categories/{$this->coding->id}/image")
        ->assertOk()
        ->assertJsonPath('data.has_own_image', false)
        ->assertJsonPath('data.default_image', "/storage/categories/{$this->coding->id}.svg");
    Storage::disk('public')->assertMissing(substr($path, strlen('/storage/')));
});

it('gives a new field a made picture, and only an admin can change it', function () {
    $id = categoryImageAs($this, $this->adminToken)
        ->postJson('/api/v1/admin/job-categories', ['name' => 'نقل'])
        ->assertCreated()
        ->assertJsonPath('data.default_image', fn($url) => str_ends_with($url, '.svg'))
        ->json('data.id');
    expect(Storage::disk('public')->get("categories/{$id}.svg"))->toContain('🚚');

    $userToken = User::factory()->create()->createToken('this-device')->plainTextToken;
    categoryImageAs($this, $userToken)
        ->deleteJson("/api/v1/admin/job-categories/{$id}/image")
        ->assertForbidden();
    categoryImageAs($this, $this->adminToken)
        ->post("/api/v1/admin/job-categories/{$id}/image", [], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonPath('errors.image.0', 'requiredField');
});
