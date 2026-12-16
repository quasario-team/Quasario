<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Page\StoreBlockItemRequest;
use App\Http\Requests\Page\StoreBlockRequest;
use App\Http\Requests\Page\UpdateBlockItemRequest;
use App\Http\Requests\Page\UpdateBlockRequest;
use App\Http\Resources\PageBlockItemResource;
use App\Http\Resources\PageBlockResource;
use App\Http\Resources\PageResource;
use App\Models\PageBlock;
use App\Models\ProfilePage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 27: the blocks of a page (text, pictures, video, sound) and the pictures inside a block.
class MyPageBlockController extends Controller
{
    // POST /me/pages/{page}/blocks : a new block at the end of the page.
    public function store(StoreBlockRequest $request, int $page): JsonResponse
    {
        $model = MyPageController::ownedPage($request, $page);
        $data = $request->validated();
        $type = $data['type'];

        $block = DB::transaction(function () use ($request, $model, $data, $type) {
            ProfilePage::whereKey($model->id)->lockForUpdate()->first();

            if ($model->blocks()->count() >= ProfilePage::MAX_BLOCKS) {
                throw new DomainError('pageFull', 409, 'A page can have at most 200 blocks.');
            }

            $videoPath = $type === 'video' && $request->hasFile('video')
                ? $request->file('video')->store("pages/{$model->id}/videos", 'public')
                : null;
            $audioPath = $type === 'audio'
                ? $request->file('audio')->store("pages/{$model->id}/audio", 'public')
                : null;

            return $model->blocks()->create([
                'type' => $type,
                'position' => (int) $model->blocks()->max('position') + 1,
                'layout' => $data['layout'] ?? match ($type) {
                    'images' => 'cards',
                    'text' => 'normal',
                    'prices' => 'list',
                    'button' => 'primary',
                    'divider' => 'line',
                    'canvas' => 'free',
                    'faq' => 'list',
                    'stats' => 'row',
                    default => null,
                },
                'animation' => $type === 'images' ? ($data['animation'] ?? 'none') : 'none',
                'body' => in_array($type, ['text', 'audio', 'button'], true) ? ($data['body'] ?? null) : null,
                'video_url' => $type === 'video' && ! $videoPath ? $data['video_url'] : null,
                'video_path' => $videoPath,
                'audio_path' => $audioPath,
                'style' => in_array($type, ['text', 'images'], true) ? ($data['style'] ?? null) : null,
                'data' => match (true) {
                    in_array($type, PageBlock::ROW_TYPES, true) => $data['data'] ?? ['rows' => []],
                    $type === 'canvas' => $data['data'] ?? ['ratio' => '16:9', 'bg' => ['kind' => 'none'], 'layers' => []],
                    $type === 'button' => ['url' => $data['data']['url'] ?? null],
                    default => null,
                },
                'look' => $data['look'] ?? null,
            ]);
        });
        $model->touch();

        return (new PageBlockResource($block->load('items')))->response()->setStatusCode(201);
    }

    // PATCH /me/pages/{page}/blocks/{block}
    public function update(UpdateBlockRequest $request, int $page, int $block): PageBlockResource
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->findOrFail($block);
        $data = $request->validated();

        // Only the fields that fit the type of the block are kept.
        $allowed = match ($part->type) {
            'text' => ['layout', 'body', 'style', 'look'],
            'images' => ['layout', 'animation', 'style', 'look'],
            'video' => ['video_url', 'look'],
            'audio' => ['body', 'look'],
            'prices' => ['layout', 'data', 'style', 'look'],
            'button' => ['layout', 'body', 'data', 'look'],
            'divider' => ['layout', 'look'],
            'faq', 'stats', 'canvas' => ['layout', 'data', 'look'],
        };
        $data = array_intersect_key($data, array_flip($allowed));
        $layouts = PageBlock::layoutsFor($part->type);
        if (array_key_exists('layout', $data) && ! in_array($data['layout'], $layouts, true)) {
            unset($data['layout']);
        }
        if ($part->type === 'video' && isset($data['video_url']) && $part->video_path) {
            // A link replaces the uploaded video.
            Storage::disk('public')->delete($part->video_path);
            $data['video_path'] = null;
        }

        $part->update($data);
        $model->touch();

        return new PageBlockResource($part->load(['items' => fn($query) => $query->orderBy('position')]));
    }

    // DELETE /me/pages/{page}/blocks/{block} : the block and its pictures / video.
    public function destroy(Request $request, int $page, int $block): Response
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->with('items')->findOrFail($block);

        $paths = $part->items->pluck('image_path')->push($part->video_path)->push($part->audio_path)->push($part->bg_path)->filter()->all();
        $part->delete();
        Storage::disk('public')->delete($paths);
        $model->touch();

        return response()->noContent();
    }

    // POST /me/pages/{page}/blocks/{block}/background : a picture behind the section (replaces the old one).
    public function setBackground(\App\Http\Requests\Page\StorePageCoverRequest $request, int $page, int $block): PageBlockResource
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->findOrFail($block);
        $old = $part->bg_path;
        $part->bg_path = $request->file('image')->store("pages/{$model->id}/sections", 'public');
        $look = $part->look ?? [];
        $look['bg'] = 'image';
        $part->look = $look;
        $part->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }
        $model->touch();

        return new PageBlockResource($part->load(['items' => fn($query) => $query->orderBy('position')]));
    }

    // DELETE /me/pages/{page}/blocks/{block}/background
    public function clearBackground(Request $request, int $page, int $block): PageBlockResource
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->findOrFail($block);
        if ($part->bg_path) {
            Storage::disk('public')->delete($part->bg_path);
        }
        $part->bg_path = null;
        $look = $part->look ?? [];
        if (($look['bg'] ?? null) === 'image') {
            $look['bg'] = 'none';
        }
        $part->look = $look;
        $part->save();
        $model->touch();

        return new PageBlockResource($part->load(['items' => fn($query) => $query->orderBy('position')]));
    }

    // PUT /me/pages/{page}/blocks/order {ids: [...]} : the new order of ALL the blocks (drag and drop).
    public function order(Request $request, int $page): PageResource
    {
        $ids = $request->validate([
            'ids' => ['required', 'array', 'max:' . ProfilePage::MAX_BLOCKS],
            'ids.*' => ['integer', 'distinct'],
        ])['ids'];
        $model = MyPageController::ownedPage($request, $page);
        $current = $model->blocks()->pluck('id')->sort()->values()->all();
        $wanted = collect($ids)->map(fn($id) => (int) $id)->sort()->values()->all();
        if ($current !== $wanted) {
            throw new DomainError('invalidField', 422, 'The list must hold every block of the page once.');
        }

        DB::transaction(function () use ($model, $ids) {
            foreach (array_values($ids) as $index => $id) {
                $model->blocks()->whereKey($id)->update(['position' => $index + 1]);
            }
        });
        $model->touch();

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/blocks/{block}/copy : a copy of the block (and of its pictures) right after it.
    public function copy(Request $request, int $page, int $block): PageResource
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->with('items')->findOrFail($block);

        DB::transaction(function () use ($model, $part) {
            ProfilePage::whereKey($model->id)->lockForUpdate()->first();
            if ($model->blocks()->count() >= ProfilePage::MAX_BLOCKS) {
                throw new DomainError('pageFull', 409, 'A page can have at most 200 blocks.');
            }
            $model->blocks()->where('position', '>', $part->position)->increment('position');

            $disk = Storage::disk('public');
            $copyFile = function (?string $path) use ($disk, $model) {
                if (! $path || ! $disk->exists($path)) {
                    return null;
                }
                $new = 'pages/' . $model->id . '/copies/' . \Illuminate\Support\Str::random(32) . '.' . pathinfo($path, PATHINFO_EXTENSION);
                $disk->copy($path, $new);

                return $new;
            };

            $copy = $part->replicate(['created_at', 'updated_at']);
            $copy->position = $part->position + 1;
            $copy->video_path = $copyFile($part->video_path);
            $copy->audio_path = $copyFile($part->audio_path);
            $copy->bg_path = $copyFile($part->bg_path);
            $copy->save();

            $newIds = [];
            foreach ($part->items as $item) {
                $newItem = $item->replicate(['created_at', 'updated_at']);
                $newItem->block_id = $copy->id;
                $newItem->image_path = $copyFile($item->image_path);
                if ($newItem->image_path) {
                    $newItem->save();
                    $newIds[$item->id] = $newItem->id;
                }
            }
            // A free block points at its pictures by id: point at the copies.
            if ($copy->type === 'canvas' && is_array($copy->data)) {
                $data = $copy->data;
                foreach ($data['layers'] ?? [] as $index => $layer) {
                    if (isset($layer['item_id'])) {
                        $data['layers'][$index]['item_id'] = $newIds[$layer['item_id']] ?? null;
                    }
                }
                if (isset($data['bg']['item_id'])) {
                    $data['bg']['item_id'] = $newIds[$data['bg']['item_id']] ?? null;
                }
                $copy->data = $data;
                $copy->save();
            }
        });
        $model->touch();

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/blocks/{block}/move {direction: up|down} : swap with the neighbour.
    public function move(Request $request, int $page, int $block): PageResource
    {
        $direction = $request->validate(['direction' => ['required', 'in:up,down']])['direction'];
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->findOrFail($block);

        DB::transaction(function () use ($model, $part, $direction) {
            $neighbour = $model->blocks()
                ->where('position', $direction === 'up' ? '<' : '>', $part->position)
                ->orderBy('position', $direction === 'up' ? 'desc' : 'asc')
                ->first();
            if (! $neighbour) {
                return; // already the first / the last
            }
            [$a, $b] = [$part->position, $neighbour->position];
            $part->update(['position' => $b]);
            $neighbour->update(['position' => $a]);
        });
        $model->touch();

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/blocks/{block}/items : add one picture to a pictures block.
    public function storeItem(StoreBlockItemRequest $request, int $page, int $block): JsonResponse
    {
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->whereIn('type', ['images', 'canvas'])->findOrFail($block);

        $item = DB::transaction(function () use ($request, $model, $part) {
            PageBlock::whereKey($part->id)->lockForUpdate()->first();

            if ($part->items()->count() >= PageBlock::MAX_ITEMS) {
                throw new DomainError('blockFull', 409, 'A block can have at most 30 pictures.');
            }

            return $part->items()->create([
                'image_path' => $request->file('image')->store("pages/{$model->id}/images", 'public'),
                'title' => $request->validated('title'),
                'text' => $request->validated('text'),
                'price' => $request->validated('price'),
                'col_start' => $request->validated('col_start'),
                'row_start' => $request->validated('row_start'),
                'col_span' => $request->validated('col_span') ?? 1,
                'row_span' => $request->validated('row_span') ?? 1,
                'position' => (int) $part->items()->max('position') + 1,
            ]);
        });
        $model->touch();

        return (new PageBlockItemResource($item))->response()->setStatusCode(201);
    }

    // PATCH /me/pages/{page}/blocks/{block}/items/{item} : the words under a picture.
    public function updateItem(UpdateBlockItemRequest $request, int $page, int $block, int $item): PageBlockItemResource
    {
        $model = MyPageController::ownedPage($request, $page);
        $picture = $model->blocks()->findOrFail($block)->items()->findOrFail($item);
        $picture->update($request->validated());
        $model->touch();

        return new PageBlockItemResource($picture);
    }

    // POST /me/pages/{page}/blocks/{block}/items/{item}/move {direction: up|down} : swap with the neighbour.
    public function moveItem(Request $request, int $page, int $block, int $item): PageBlockResource
    {
        $direction = $request->validate(['direction' => ['required', 'in:up,down']])['direction'];
        $model = MyPageController::ownedPage($request, $page);
        $part = $model->blocks()->findOrFail($block);
        $picture = $part->items()->findOrFail($item);

        DB::transaction(function () use ($part, $picture, $direction) {
            $neighbour = $part->items()
                ->where('position', $direction === 'up' ? '<' : '>', $picture->position)
                ->orderBy('position', $direction === 'up' ? 'desc' : 'asc')
                ->first();
            if (! $neighbour) {
                return;
            }
            [$a, $b] = [$picture->position, $neighbour->position];
            $picture->update(['position' => $b]);
            $neighbour->update(['position' => $a]);
        });
        $model->touch();

        return new PageBlockResource($part->load(['items' => fn($query) => $query->orderBy('position')]));
    }

    // DELETE /me/pages/{page}/blocks/{block}/items/{item}
    public function destroyItem(Request $request, int $page, int $block, int $item): Response
    {
        $model = MyPageController::ownedPage($request, $page);
        $picture = $model->blocks()->findOrFail($block)->items()->findOrFail($item);

        $path = $picture->image_path;
        $picture->delete();
        Storage::disk('public')->delete($path);
        $model->touch();

        return response()->noContent();
    }
}
