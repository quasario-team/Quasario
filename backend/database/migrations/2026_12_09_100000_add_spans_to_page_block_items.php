<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Phase 27: a picture in a picture grid can be wider / taller than one cell.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('page_block_items', function (Blueprint $table) {
            $table->unsignedTinyInteger('col_span')->default(1)->after('price');
            $table->unsignedTinyInteger('row_span')->default(1)->after('col_span');
        });
    }

    public function down(): void
    {
        Schema::table('page_block_items', function (Blueprint $table) {
            $table->dropColumn(['col_span', 'row_span']);
        });
    }
};
