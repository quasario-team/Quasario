<?php

namespace Database\Seeders;

use App\Models\Area;
use App\Models\City;
use App\Models\JobCategory;
use App\Models\JobTitle;
use Illuminate\Database\Seeder;

// Phase 28: the English name of every city, area, job field and job title of the seeders.
// php artisan db:seed --class=EnglishNameSeeder
// Only an empty name_en is filled: a name the admin wrote stays (running it again changes nothing).
class EnglishNameSeeder extends Seeder
{
    public function run(): void
    {
        $names = require __DIR__ . '/data/english_names.php';
        $filled = 0;

        foreach ([City::class, Area::class, JobCategory::class, JobTitle::class] as $model) {
            $model::whereNull('name_en')->get()->each(function ($row) use ($names, &$filled) {
                $english = $names[self::plain($row->name)] ?? null;
                if ($english !== null) {
                    $row->update(['name_en' => $english]);
                    $filled++;
                }
            });
        }

        $this->command?->info("English names added: {$filled}");
    }

    // Without the small signs (shadda, fatha...) and extra spaces, like the keys of the list.
    public static function plain(string $name): string
    {
        $name = preg_replace('/[\x{064B}-\x{0652}\x{0640}]/u', '', $name);

        return trim(preg_replace('/\s+/u', ' ', $name));
    }
}
