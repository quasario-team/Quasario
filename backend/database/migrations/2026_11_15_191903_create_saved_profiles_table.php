<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD saved_profiles: profile A (the one who saves) keeps profile B in its favourites.
        Schema::create('saved_profiles', function (Blueprint $table) {
            $table->id();
            // Deleting either profile deletes the row too.
            $table->foreignId('profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->foreignId('saved_profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->timestamps();

            // The same profile cannot be saved twice by the same profile.
            $table->unique(['profile_id', 'saved_profile_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_profiles');
    }
};
