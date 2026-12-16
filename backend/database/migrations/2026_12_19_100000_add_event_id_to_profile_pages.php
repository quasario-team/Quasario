<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// An event is designed like a page: its content is a profile page that belongs to the event.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->foreignId('event_id')->nullable()->unique()->constrained('events')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('profile_pages', function (Blueprint $table) {
            $table->dropConstrainedForeignId('event_id');
        });
    }
};
