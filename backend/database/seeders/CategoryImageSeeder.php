<?php

namespace Database\Seeders;

use App\Services\CategoryImageService;
use Illuminate\Database\Seeder;

// Phase 17: a default card picture for every job field that has none yet.
// php artisan db:seed --class=CategoryImageSeeder
class CategoryImageSeeder extends Seeder
{
    public function run(CategoryImageService $images): void
    {
        $count = $images->generateMissing();

        $this->command?->info("Default pictures made: {$count}");
    }
}
