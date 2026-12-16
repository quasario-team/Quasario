<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The card picture of an event (chosen by the owner) and more pictures in one post.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('card_image')->nullable()->after('longitude');
        });

        Schema::table('event_posts', function (Blueprint $table) {
            $table->json('extra_images')->nullable()->after('image_path');
        });
    }

    public function down(): void
    {
        Schema::table('event_posts', function (Blueprint $table) {
            $table->dropColumn('extra_images');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('card_image');
        });
    }
};
