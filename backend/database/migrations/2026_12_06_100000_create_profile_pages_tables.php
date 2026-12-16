<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Phase 27: the Pages of a profile. A page is a long list of blocks (text, pictures, video),
// and it can have ONE file box with folders of files (PDF, Word, Excel ...).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profile_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('profile_id')->constrained()->cascadeOnDelete();
            $table->string('title', 100);
            $table->boolean('has_file_box')->default(false);
            $table->timestamps();

            $table->index(['profile_id', 'id']);
        });

        Schema::create('page_blocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('page_id')->constrained('profile_pages')->cascadeOnDelete();
            $table->string('type', 20); // text | images | video
            $table->unsignedInteger('position');
            // text: normal | heading | quote. images: single | gallery | products | services | carousel.
            $table->string('layout', 20)->nullable();
            // images: none | fade | slide | zoom | float.
            $table->string('animation', 20)->default('none');
            $table->text('body')->nullable(); // the text of a text block
            $table->string('video_url', 500)->nullable(); // YouTube or Vimeo address
            $table->string('video_path')->nullable(); // or an uploaded video file
            $table->timestamps();

            $table->index(['page_id', 'position']);
        });

        Schema::create('page_block_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('block_id')->constrained('page_blocks')->cascadeOnDelete();
            $table->string('image_path');
            $table->string('title', 100)->nullable();
            $table->string('text', 500)->nullable();
            $table->string('price', 50)->nullable(); // free text: "25,000 SYP", "from $10"
            $table->unsignedInteger('position');
            $table->timestamps();

            $table->index(['block_id', 'position']);
        });

        Schema::create('page_folders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('page_id')->constrained('profile_pages')->cascadeOnDelete();
            $table->string('name', 100);
            $table->timestamps();
        });

        Schema::create('page_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('folder_id')->constrained('page_folders')->cascadeOnDelete();
            $table->string('name'); // the name of the file on the owner's computer
            $table->string('path'); // on the private disk
            $table->unsignedBigInteger('size');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('page_files');
        Schema::dropIfExists('page_folders');
        Schema::dropIfExists('page_block_items');
        Schema::dropIfExists('page_blocks');
        Schema::dropIfExists('profile_pages');
    }
};
