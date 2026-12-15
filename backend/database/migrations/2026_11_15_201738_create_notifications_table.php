<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD notifications: our own table (not the Laravel one), one row = one notification.
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            // The account that receives it. Deleting the account deletes its notifications.
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            // The profile that receives it; NULL = for the whole account (e.g. ban / unban).
            $table->foreignId('profile_id')->nullable()->constrained('profiles')->cascadeOnDelete();
            // A text checked by App\Enums\NotificationType (no MySQL enum: a new type needs no migration).
            $table->string('type', 40);
            // Ids and names at the moment of sending, e.g. {"section_id": 3, "section_name": "Team"}.
            $table->json('data');
            $table->boolean('is_read')->default(false);
            $table->timestamps();

            // The list asks "mine, of this profile, newest first" very often.
            $table->index(['user_id', 'profile_id', 'is_read']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
    }
};
