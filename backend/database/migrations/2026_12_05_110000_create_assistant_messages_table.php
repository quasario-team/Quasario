<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// The conversation of a profile with the assistant: every question with its answer.
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assistant_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('profile_id')->constrained()->cascadeOnDelete();
            $table->text('question');
            $table->text('reply');
            // [{id, name}] of the job titles the assistant found.
            $table->json('job_titles')->nullable();
            // [{id, distance_km}] of the suggested providers (the cards are read again when shown).
            $table->json('providers')->nullable();
            $table->timestamps();

            $table->index(['profile_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assistant_messages');
    }
};
