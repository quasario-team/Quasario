<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD endorsement_requests: "please endorse my work", from one profile to another.
        Schema::create('endorsement_requests', function (Blueprint $table) {
            $table->id();
            // The profile that WANTS the endorsement (the page that will show it).
            $table->foreignId('requester_profile_id')->constrained('profiles')->cascadeOnDelete();
            // The profile that is ASKED to write it.
            $table->foreignId('endorser_profile_id')->constrained('profiles')->cascadeOnDelete();
            // pending | accepted | rejected, checked by App\Enums\EndorsementStatus (no MySQL enum).
            $table->string('status', 20)->default('pending');
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            // "Requests waiting for me" quickly.
            $table->index(['endorser_profile_id', 'status']);
            // "Did I already ask him and he did not answer yet?" quickly.
            $table->index(['requester_profile_id', 'endorser_profile_id', 'status'], 'endorsement_requests_pair_index');
        });

        // ERD endorsement_request_images: the pictures of the work, uploaded from the device.
        Schema::create('endorsement_request_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('endorsement_request_id')->constrained('endorsement_requests')->cascadeOnDelete();
            $table->string('image_path');
            $table->timestamps();
        });

        // ERD endorsements: what the endorser wrote when he accepted (one per request).
        Schema::create('endorsements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('endorsement_request_id')->unique()->constrained('endorsement_requests')->cascadeOnDelete();
            $table->text('comment');
            $table->unsignedTinyInteger('rating'); // 1..5, checked by the request class
            $table->timestamps();
        });
    }

    public function down(): void
    {
        // The opposite order: the tables that point to endorsement_requests go first.
        Schema::dropIfExists('endorsements');
        Schema::dropIfExists('endorsement_request_images');
        Schema::dropIfExists('endorsement_requests');
    }
};
