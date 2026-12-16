<?php

use App\Models\Area;
use App\Models\City;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// The cities list becomes the 14 governorates only.
// Every old town city becomes an area of its governorate: its profiles and events move to the
// governorate, its profiles get the new area, and its own areas move too. Then the town city is deleted.
return new class extends Migration
{
    private const TOWNS = [
        'ريف دمشق' => ['دوما', 'جرمانا', 'صحنايا', 'داريا', 'قدسيا', 'التل', 'الزبداني', 'قطنا', 'النبك', 'يبرود', 'الكسوة', 'معضمية الشام', 'القطيفة'],
        'حلب' => ['منبج', 'الباب', 'إعزاز', 'عفرين', 'السفيرة', 'جرابلس', 'عين العرب', 'دير حافر', 'الأتارب'],
        'حمص' => ['تدمر', 'تلكلخ', 'القصير', 'الرستن', 'تلبيسة', 'المخرم', 'القريتين'],
        'حماة' => ['سلمية', 'مصياف', 'محردة', 'السقيلبية', 'صوران', 'كفرزيتا'],
        'اللاذقية' => ['جبلة', 'القرداحة', 'الحفة', 'كسب'],
        'طرطوس' => ['بانياس', 'صافيتا', 'الدريكيش', 'الشيخ بدر', 'القدموس'],
        'إدلب' => ['معرة النعمان', 'أريحا', 'جسر الشغور', 'سراقب', 'حارم', 'سلقين', 'خان شيخون', 'الدانا'],
        'دير الزور' => ['الميادين', 'البوكمال'],
        'الرقة' => ['الطبقة', 'تل أبيض'],
        'الحسكة' => ['القامشلي', 'رأس العين', 'المالكية', 'عامودا', 'الدرباسية', 'الشدادي'],
        'درعا' => ['نوى', 'الصنمين', 'إزرع', 'بصرى الشام', 'طفس', 'جاسم', 'داعل'],
        'السويداء' => ['شهبا', 'صلخد', 'القريا'],
        'القنيطرة' => ['خان أرنبة'],
    ];

    public function up(): void
    {
        DB::transaction(function () {
            foreach (self::TOWNS as $governorateName => $towns) {
                $towns = City::whereIn('name', $towns)->get();
                if ($towns->isEmpty()) {
                    continue;
                }
                $governorate = City::firstOrCreate(['name' => $governorateName]);

                foreach ($towns as $town) {
                    $townArea = $governorate->areas()->firstOrCreate(['name' => $town->name]);

                    foreach (Area::where('city_id', $town->id)->get() as $area) {
                        $target = $governorate->areas()->firstOrCreate(['name' => $area->name]);
                        DB::table('profiles')->where('area_id', $area->id)->update(['area_id' => $target->id]);
                        $area->delete();
                    }

                    DB::table('profiles')->where('city_id', $town->id)->whereNull('area_id')->update(['area_id' => $townArea->id]);
                    DB::table('profiles')->where('city_id', $town->id)->update(['city_id' => $governorate->id]);
                    DB::table('events')->where('city_id', $town->id)->update(['city_id' => $governorate->id]);
                    $town->delete();
                }
            }
        });
    }

    // The towns stay areas: the old cities are not made again.
    public function down(): void {}
};
