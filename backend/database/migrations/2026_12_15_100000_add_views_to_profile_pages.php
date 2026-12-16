<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// A counter of the visits of a page (only its owner sees it).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->unsignedBigInteger('views_count')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->dropColumn('views_count');
        });
    }
};
