<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Events use the page builder only: every old post becomes a text section + a pictures section
// of the event page, then the posts table (and the reports of posts) are removed.
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('event_posts')) {
            DB::transaction(function () {
                $now = now();
                foreach (DB::table('events')->orderBy('id')->get() as $event) {
                    $pageId = DB::table('profile_pages')->where('event_id', $event->id)->value('id')
                        ?? DB::table('profile_pages')->insertGetId([
                            'profile_id' => $event->profile_id,
                            'event_id' => $event->id,
                            'title' => mb_substr($event->name, 0, 100),
                            'created_at' => $now,
                            'updated_at' => $now,
                        ]);

                    $posts = DB::table('event_posts')->where('event_id', $event->id)->orderBy('id')->get();
                    $position = (int) DB::table('page_blocks')->where('page_id', $pageId)->max('position');

                    foreach ($posts as $post) {
                        if ($post->text !== null && $post->text !== '') {
                            DB::table('page_blocks')->insert([
                                'page_id' => $pageId, 'type' => 'text', 'layout' => 'normal',
                                'body' => $post->text, 'position' => ++$position,
                                'created_at' => $now, 'updated_at' => $now,
                            ]);
                        }
                        $paths = [$post->image_path, ...(json_decode($post->extra_images ?? '[]', true) ?: [])];
                        $blockId = DB::table('page_blocks')->insertGetId([
                            'page_id' => $pageId, 'type' => 'images',
                            'layout' => count($paths) > 1 ? 'gallery' : 'single',
                            'position' => ++$position,
                            'created_at' => $now, 'updated_at' => $now,
                        ]);
                        foreach ($paths as $index => $path) {
                            DB::table('page_block_items')->insert([
                                'block_id' => $blockId, 'image_path' => $path, 'position' => $index + 1,
                                'created_at' => $now, 'updated_at' => $now,
                            ]);
                        }
                    }

                    // The card keeps a picture: the first old post, when the owner chose none.
                    if ($event->card_image === null && $posts->isNotEmpty()) {
                        DB::table('events')->where('id', $event->id)->update(['card_image' => $posts->first()->image_path]);
                    }
                }

                DB::table('reports')->where('target_type', 'post')->delete();
            });
        }

        if (Schema::hasColumn('reports', 'event_post_id')) {
            Schema::table('reports', function (Blueprint $table) {
                $table->dropConstrainedForeignId('event_post_id');
            });
        }
        Schema::dropIfExists('event_posts');
    }

    // The old posts are not brought back (their pictures stay in the pages).
    public function down(): void
    {
        Schema::create('event_posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('image_path');
            $table->json('extra_images')->nullable();
            $table->text('text')->nullable();
            $table->timestamps();
        });
        Schema::table('reports', function (Blueprint $table) {
            $table->foreignId('event_post_id')->nullable()->after('event_id')->constrained('event_posts')->cascadeOnDelete();
        });
    }
};
