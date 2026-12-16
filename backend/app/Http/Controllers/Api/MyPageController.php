<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Page\StorePageBackgroundRequest;
use App\Http\Requests\Page\StorePageCoverRequest;
use App\Http\Requests\Page\StorePageRequest;
use App\Http\Requests\Page\UpdatePageRequest;
use App\Http\Resources\PageResource;
use App\Http\Resources\PageSummaryResource;
use App\Models\PageBlockItem;
use App\Models\Profile;
use App\Models\ProfilePage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 27: the owner makes and changes the pages of a profile.
class MyPageController extends Controller
{
    // GET /me/profiles/{profile}/pages : my pages, the oldest first, with my limit (30 or 10).
    public function index(Request $request, int $profile): AnonymousResourceCollection
    {
        $model = $request->user()->profiles()->findOrFail($profile);

        return PageSummaryResource::collection(self::summaries($model->pages()))
            ->additional(['meta' => ['limit' => ProfilePage::limitFor($model)]]);
    }

    // POST /me/profiles/{profile}/pages : a new empty page (409 pageLimitReached at the limit).
    public function store(StorePageRequest $request, int $profile): JsonResponse
    {
        $model = $request->user()->profiles()->findOrFail($profile);

        $page = DB::transaction(function () use ($request, $model) {
            // Lock the profile row: two clicks at the same time cannot pass the limit together.
            Profile::whereKey($model->id)->lockForUpdate()->first();

            if ($model->pages()->count() >= ProfilePage::limitFor($model)) {
                throw new DomainError('pageLimitReached', 409, 'This profile has the most pages it can have.');
            }

            return $model->pages()->create(['title' => $request->validated('title')]);
        });

        return (new PageResource($page->loadContent()))->response()->setStatusCode(201);
    }

    // GET /me/pages/{page} : the whole page, for the edit screen.
    public function show(Request $request, int $page): PageResource
    {
        return new PageResource(self::ownedPage($request, $page)->loadContent());
    }

    // PATCH /me/pages/{page} : new title, file box on / off.
    public function update(UpdatePageRequest $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        $data = $request->validated();

        // Switching to a colour / gradient / nothing drops the uploaded background file.
        if (array_key_exists('bg_kind', $data) && $model->bg_path) {
            Storage::disk('public')->delete($model->bg_path);
            $model->bg_path = null;
        }
        $model->update($data);

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/cover : the cover picture (replaces the old one).
    public function setCover(StorePageCoverRequest $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        $old = $model->header_path;
        $model->header_path = $request->file('image')->store("pages/{$model->id}/header", 'public');
        $model->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/thumb : the picture of the page's card in the list.
    public function setThumb(StorePageCoverRequest $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        $old = $model->thumb_path;
        $model->thumb_path = $request->file('image')->store("pages/{$model->id}/thumb", 'public');
        $model->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return new PageResource($model->loadContent());
    }

    // DELETE /me/pages/{page}/thumb
    public function clearThumb(Request $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        if ($model->thumb_path) {
            Storage::disk('public')->delete($model->thumb_path);
            $model->thumb_path = null;
            $model->save();
        }

        return new PageResource($model->loadContent());
    }

    // DELETE /me/pages/{page}/cover
    public function clearCover(Request $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        if ($model->header_path) {
            Storage::disk('public')->delete($model->header_path);
            $model->header_path = null;
            $model->save();
        }

        return new PageResource($model->loadContent());
    }

    // POST /me/pages/{page}/background : a picture or a moving file (replaces the old one).
    public function setBackground(StorePageBackgroundRequest $request, int $page): PageResource
    {
        $model = self::ownedPage($request, $page);
        $file = $request->file('file');
        $moving = in_array($file->getMimeType(), ['image/gif', 'video/mp4', 'video/webm'], true);
        $old = $model->bg_path;

        $model->bg_path = $file->store("pages/{$model->id}/background", 'public');
        $model->bg_kind = $moving ? 'media' : 'image';
        $model->bg_style = ['dim' => (int) ($request->validated('dim') ?? ($model->bg_style['dim'] ?? 35))];
        $model->save();
        if ($old) {
            Storage::disk('public')->delete($old);
        }

        return new PageResource($model->loadContent());
    }

    // DELETE /me/pages/{page} : the page, its blocks, pictures, video and files.
    public function destroy(Request $request, int $page): Response
    {
        $model = self::ownedPage($request, $page);
        $id = $model->id;
        $model->delete(); // the blocks, items, folders and files rows go with it (cascade)

        Storage::disk('public')->deleteDirectory("pages/{$id}");
        Storage::disk('local')->deleteDirectory("page-files/{$id}");

        return response()->noContent();
    }

    // One of MY pages (any of my profiles), or 404.
    public static function ownedPage(Request $request, int $page): ProfilePage
    {
        return ProfilePage::query()->ownedBy($request->user())->findOrFail($page);
    }

    // The list with the first picture of each page and how many blocks it has.
    public static function summaries($query)
    {
        return $query
            ->select('profile_pages.*')
            ->addSelect(['cover_path' => PageBlockItem::query()
                ->select('page_block_items.image_path')
                ->join('page_blocks', 'page_blocks.id', '=', 'page_block_items.block_id')
                ->whereColumn('page_blocks.page_id', 'profile_pages.id')
                ->orderBy('page_blocks.position')
                ->orderBy('page_block_items.position')
                ->limit(1)])
            ->withCount('blocks')
            ->orderBy('profile_pages.id')
            ->get();
    }
}
