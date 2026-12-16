<?php

use App\Models\City;
use App\Models\JobCategory;
use App\Models\JobTitle;
use App\Models\User;
use Database\Seeders\CategoryImageSeeder;
use Database\Seeders\CitySeeder;
use Database\Seeders\DemoSeeder;
use Database\Seeders\EnglishNameSeeder;
use Database\Seeders\JobCategorySeeder;
use Database\Seeders\JobTitleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

beforeEach(function () {
    Storage::fake('public');
});

it('adds the 14 Syrian governorates once', function () {
    $this->seed(CitySeeder::class);
    $count = City::count();

    foreach (CitySeeder::GOVERNORATES as $governorate) {
        expect(City::where('name', $governorate)->exists())->toBeTrue();
    }
    expect(count(CitySeeder::GOVERNORATES))->toBe(14)
        ->and($count)->toBe(14);

    $this->seed(CitySeeder::class);
    expect(City::count())->toBe($count);
});

it('adds every job field with its job titles once', function () {
    $this->seed(JobTitleSeeder::class); // it runs JobCategorySeeder itself
    $fields = JobCategory::count();
    $titles = JobTitle::count();

    expect($fields)->toBe(count(JobCategorySeeder::FIELDS))
        ->and($fields)->toBe(75)
        ->and($titles)->toBe(994);
    // No empty field: every field has at least 3 titles (except the single field «أخرى»).
    JobCategory::withCount('jobTitles')->where('name', '!=', 'أخرى')->get()
        ->each(fn(JobCategory $field) => expect($field->job_titles_count)->toBeGreaterThanOrEqual(3));

    $this->seed(JobTitleSeeder::class);
    expect(JobCategory::count())->toBe($fields)->and(JobTitle::count())->toBe($titles);
});

it('gives every seeded field its own icon (not the general one)', function () {
    $this->seed(JobCategorySeeder::class);
    $this->seed(CategoryImageSeeder::class);

    JobCategory::all()->each(fn(JobCategory $field) => expect(Storage::disk('public')->get($field->default_image))
        ->not->toContain('🧰'));
});

it('the demo data adds no city, job field or job title', function () {
    $this->seed(CitySeeder::class);
    $this->seed(JobTitleSeeder::class);
    $lists = [City::count(), JobCategory::count(), JobTitle::count()];

    $this->seed(DemoSeeder::class);

    expect([City::count(), JobCategory::count(), JobTitle::count()])->toBe($lists)
        ->and(User::where('username', 'demo_sara')->exists())->toBeTrue();
});

it('the demo data stops with a clear message when the lists are missing', function () {
    expect(fn() => $this->seed(DemoSeeder::class))
        ->toThrow(RuntimeException::class, 'Run CitySeeder and JobTitleSeeder first');

    expect(User::where('username', 'demo_sara')->exists())->toBeFalse();
});

it('gives the seeded lists their English names once, and keeps a name the admin wrote', function () {
    $this->seed([CitySeeder::class, JobTitleSeeder::class]);
    $plumber = JobTitle::where('name', 'سبّاك')->first();
    $plumber->update(['name_en' => 'Plumber (admin)']);

    $this->seed(EnglishNameSeeder::class);
    $this->seed(EnglishNameSeeder::class);

    expect(City::where('name', 'دمشق')->value('name_en'))->toBe('Damascus')
        ->and(JobCategory::where('name', 'مطاعم ومقاهي')->value('name_en'))->toBe('Restaurants & Cafés')
        ->and($plumber->fresh()->name_en)->toBe('Plumber (admin)')
        ->and(JobTitle::whereNull('name_en')->count())->toBe(0)
        ->and(JobCategory::whereNull('name_en')->count())->toBe(0);
});
