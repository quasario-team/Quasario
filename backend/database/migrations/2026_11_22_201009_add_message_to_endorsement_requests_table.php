<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The words of the requester: "Hello, I fixed your kitchen, please rate my work".
        // nullable: the requests made before this change have no message.
        Schema::table('endorsement_requests', function (Blueprint $table) {
            $table->text('message')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('endorsement_requests', function (Blueprint $table) {
            $table->dropColumn('message');
        });
    }
};
