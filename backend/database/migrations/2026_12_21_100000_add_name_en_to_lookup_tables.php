<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Phase 28: the English name of a city, an area, a job field and a job title.
// The admin writes it next to the Arabic name; empty = the Arabic name is shown.
// EnglishNameSeeder fills it for the rows of the seeders.
return new class extends Migration
{
    private const TABLES = ['cities' => 100, 'areas' => 100, 'job_categories' => 150, 'job_titles' => 100];

    public function up(): void
    {
        foreach (self::TABLES as $table => $length) {
            Schema::table($table, function (Blueprint $blueprint) use ($length) {
                $blueprint->string('name_en', $length)->nullable()->after('name');
            });
        }
    }

    public function down(): void
    {
        foreach (array_keys(self::TABLES) as $table) {
            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->dropColumn('name_en');
            });
        }
    }
};
