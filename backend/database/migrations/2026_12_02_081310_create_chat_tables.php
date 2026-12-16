<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD conversations: ONE conversation between two profiles.
        // profile_one_id is always the SMALLER id, so (5, 9) and (9, 5) are the same row.
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            // Delete a profile = its conversations (and their messages) go with it.
            $table->foreignId('profile_one_id')->constrained('profiles')->cascadeOnDelete();
            $table->foreignId('profile_two_id')->constrained('profiles')->cascadeOnDelete();
            // The time of the newest message (null = opened, nothing sent yet). The list is sorted by it.
            $table->timestamp('last_message_at')->nullable();
            $table->timestamps();

            // Two profiles have at most ONE conversation (two clicks at once cannot make two).
            $table->unique(['profile_one_id', 'profile_two_id']);
        });

        // ERD messages: a text, a file (JPG / PNG / PDF), or both.
        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->foreignId('sender_profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->text('body')->nullable();
            // The file on the PRIVATE disk (storage/app/private/chat/...): no public link.
            $table->string('attachment_path')->nullable();
            // When the other profile opened the conversation (null = not read yet).
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            // "The messages of this conversation, in order" quickly.
            $table->index(['conversation_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
