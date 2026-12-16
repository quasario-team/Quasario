<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The areas (neighbourhoods) inside each city. A profile may choose one area of its city.
return new class extends Migration
{
    public function up(): void
    {
        // A lookup table like cities: no timestamps.
        Schema::create('areas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('city_id')->constrained('cities')->cascadeOnDelete();
            $table->string('name', 100);

            // The same area name may exist in two cities, but not twice in one.
            $table->unique(['city_id', 'name']);
        });

        // NULL = no area chosen (all old profiles).
        Schema::table('profiles', function (Blueprint $table) {
            $table->foreignId('area_id')->nullable()->after('city_id')
                ->constrained('areas')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('profiles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('area_id');
        });

        Schema::dropIfExists('areas');
    }
};
