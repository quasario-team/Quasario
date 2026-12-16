<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Phase 27: where a picture sits in a picture grid (first column / first row, counted from 1).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('page_block_items', function (Blueprint $table) {
            $table->unsignedTinyInteger('col_start')->nullable()->after('row_span');
            $table->unsignedTinyInteger('row_start')->nullable()->after('col_start');
        });
    }

    public function down(): void
    {
        Schema::table('page_block_items', function (Blueprint $table) {
            $table->dropColumn(['col_start', 'row_start']);
        });
    }
};
