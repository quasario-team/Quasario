<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The design of a whole page (theme) and of each of its sections (look).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->json('theme')->nullable();
        });
        Schema::table('page_blocks', function (Blueprint $table) {
            $table->json('look')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->dropColumn('theme');
        });
        Schema::table('page_blocks', function (Blueprint $table) {
            $table->dropColumn('look');
        });
    }
};
