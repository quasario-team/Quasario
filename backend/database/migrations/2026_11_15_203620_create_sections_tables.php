<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD sections: a box on a profile page, "Our team" or "Contacts".
        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            // The profile that owns the section. Deleting the profile deletes its sections.
            $table->foreignId('profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->string('name', 100);
            // team | contacts. A text checked by App\Enums\SectionType (no MySQL enum),
            // so a new kind later needs no migration.
            $table->string('type', 20);
            $table->string('phone', 20)->nullable();
            $table->string('email')->nullable();
            $table->timestamps();
        });

        // ERD section_members: the profiles that ACCEPTED to be in a section.
        Schema::create('section_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained('sections')->cascadeOnDelete();
            // The member is a profile. Deleting that profile removes it from every section.
            $table->foreignId('member_profile_id')->constrained('profiles')->cascadeOnDelete();
            $table->timestamps();

            // The same profile cannot be in the same section twice.
            $table->unique(['section_id', 'member_profile_id']);
        });

        // ERD section_invitations: "come and join my section" (accepted / rejected in R4).
        Schema::create('section_invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained('sections')->cascadeOnDelete();
            $table->foreignId('invitee_profile_id')->constrained('profiles')->cascadeOnDelete();
            // pending | accepted | rejected, checked by App\Enums\InvitationStatus.
            $table->string('status', 20)->default('pending');
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            // "My invitations" looks for (invitee, pending) quickly.
            $table->index(['invitee_profile_id', 'status']);
            // "Is there already a pending invitation in this section for him?" quickly.
            $table->index(['section_id', 'invitee_profile_id', 'status']);
        });
    }

    public function down(): void
    {
        // The opposite order: the tables that point to "sections" go first.
        Schema::dropIfExists('section_invitations');
        Schema::dropIfExists('section_members');
        Schema::dropIfExists('sections');
    }
};
