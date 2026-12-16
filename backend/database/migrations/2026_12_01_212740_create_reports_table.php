<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ERD reports: an account tells the admins that a page, an event or a post breaks the rules.
        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            // The account that sent the report. Delete the account = delete its reports.
            $table->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            // profile | event | post, checked by App\Enums\ReportTarget (no MySQL enum).
            $table->string('target_type', 20);
            // Exactly ONE of these three is filled (the one of target_type); the code checks it.
            // Delete the content = its reports go with it.
            $table->foreignId('profile_id')->nullable()->constrained('profiles')->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained('events')->cascadeOnDelete();
            $table->foreignId('event_post_id')->nullable()->constrained('event_posts')->cascadeOnDelete();
            $table->string('reason', 500);
            // pending | resolved | dismissed, checked by App\Enums\ReportStatus.
            $table->string('status', 20)->default('pending');
            // The admin who answered. Delete that admin = keep the report, forget the admin.
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('handled_at')->nullable();
            $table->timestamps();

            // "The waiting reports, the oldest first" (the admin list) quickly.
            $table->index(['status', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reports');
    }
};
