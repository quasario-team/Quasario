<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The picture the owner chooses for the card of a page (in the pages list of the profile).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->string('thumb_path')->nullable()->after('header_path');
        });
    }

    public function down(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->dropColumn('thumb_path');
        });
    }
};
