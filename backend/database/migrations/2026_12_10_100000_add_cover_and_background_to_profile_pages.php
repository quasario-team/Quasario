<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Phase 27: a page can have a cover picture and a background (a picture, a moving file,
// a colour or a gradient).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->string('header_path')->nullable()->after('title');
            $table->string('bg_kind', 20)->default('none')->after('header_path'); // none|image|media|color|gradient
            $table->string('bg_path')->nullable()->after('bg_kind');
            $table->json('bg_style')->nullable()->after('bg_path'); // colour / gradient / dim
        });
    }

    public function down(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->dropColumn(['header_path', 'bg_kind', 'bg_path', 'bg_style']);
        });
    }
};
