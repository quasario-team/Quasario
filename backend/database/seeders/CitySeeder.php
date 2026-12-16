<?php

namespace Database\Seeders;

use App\Models\City;
use Illuminate\Database\Seeder;

// The Syrian cities: the 14 governorates only. The towns and neighbourhoods of each one are its areas (AreaSeeder).
// php artisan db:seed --class=CitySeeder  (firstOrCreate: running it again adds nothing)
// The admin adds, renames and deletes cities later from the Lists page.
class CitySeeder extends Seeder
{
    public const GOVERNORATES = [
        'دمشق',
        'ريف دمشق',
        'حلب',
        'حمص',
        'حماة',
        'اللاذقية',
        'طرطوس',
        'إدلب',
        'دير الزور',
        'الرقة',
        'الحسكة',
        'درعا',
        'السويداء',
        'القنيطرة',
    ];

    public function run(): void
    {
        $before = City::count();

        foreach (self::GOVERNORATES as $governorate) {
            City::firstOrCreate(['name' => $governorate]);
        }

        $this->command?->info('Cities added: ' . (City::count() - $before));
    }
}
