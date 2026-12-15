<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD events: an event or an offer of a VERIFIED profile, checked by an admin before it is public.
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            // The profile that owns the event. Delete the profile = delete its events.
            $table->foreignId('profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->string('name', 150);
            $table->text('description');
            $table->date('start_date');
            $table->date('end_date'); // >= start_date, checked by the request class
            // Where the event happens (chosen on a map).
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            // Copied from the owner profile when the event is created (for the city filter).
            // A city that has events cannot be deleted (restrict).
            $table->foreignId('city_id')->constrained('cities')->restrictOnDelete();
            // pending | accepted | rejected, checked by App\Enums\EventStatus (no MySQL enum).
            $table->string('status', 20)->default('pending');
            $table->timestamps();

            // "Public events of a city, newest first" and "the admin list" quickly.
            $table->index(['status', 'start_date']);
        });

        // ERD event_posts: the pictures (with a few words) of an event. An event keeps at least one.
        Schema::create('event_posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('image_path');
            $table->text('text')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // The opposite order: event_posts points to events.
        Schema::dropIfExists('event_posts');
        Schema::dropIfExists('events');
    }
};
