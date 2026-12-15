<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD verification_requests: "please give my profile the Trust Mark", with a photo of my ID.
        Schema::create('verification_requests', function (Blueprint $table) {
            $table->id();
            // The profile that wants the badge (each profile is verified on its own).
            $table->foreignId('profile_id')->constrained('profiles')->cascadeOnDelete();
            // The path of the ID photo on the PRIVATE disk (never a public link).
            $table->string('id_image');
            // pending | accepted | rejected, checked by App\Enums\VerificationStatus (no MySQL enum).
            $table->string('status', 20)->default('pending');
            // The admin who answered (empty while pending; empty again if that admin is deleted).
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            // ERD: only ONE pending request per profile, enforced by the database.
            // VIRTUAL generated column: profile_id when pending, NULL otherwise.
            // UNIQUE ignores NULLs, so old accepted/rejected requests do not count.
            $table->unsignedBigInteger('pending_profile_id')
                ->nullable()
                ->virtualAs("CASE WHEN status = 'pending' THEN profile_id END");
            $table->unique('pending_profile_id');

            // "The admin list of waiting requests" quickly.
            $table->index(['status', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('verification_requests');
    }
};
