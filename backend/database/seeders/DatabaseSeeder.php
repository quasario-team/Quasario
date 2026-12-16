<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    // php artisan migrate:fresh --seed
    // Phase 18: the real lists first (cities, job fields, job titles), then the demo data,
    // then a default card picture for every job field (phase 17).
    // Roles are already inserted by the users migration.
    public function run(): void
    {
        $this->call(CitySeeder::class);
        $this->call(AreaSeeder::class);
        $this->call(JobCategorySeeder::class);
        $this->call(JobTitleSeeder::class);
        $this->call(EnglishNameSeeder::class); // phase 28: name_en of the lists above
        $this->call(DemoSeeder::class);
        $this->call(CategoryImageSeeder::class);
    }
}
