<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PageResource;
use App\Http\Resources\PageSummaryResource;
use App\Models\PageFile;
use App\Models\ProfilePage;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

// Phase 27: what a visitor sees: the pages of a profile, one page, and the files to download.
class PublicPageController extends Controller
{
    // GET /profiles/{profile}/pages
    public function index(int $profile): AnonymousResourceCollection
    {
        $query = ProfilePage::query()->visible()->whereNull('event_id')->where('profile_id', $profile);

        return PageSummaryResource::collection(MyPageController::summaries($query));
    }

    // GET /pages/{page}
    public function show(int $page): PageResource
    {
        $model = ProfilePage::query()->visible()->openEvent()->findOrFail($page)->loadContent();
        // A section the owner hid is not sent to visitors.
        $model->setRelation('blocks', $model->blocks->reject(fn($block) => (bool) ($block->look['hidden'] ?? false))->values());

        return new PageResource($model);
    }

    // POST /pages/{page}/view : one visit. The owner's own visits are not counted.
    public function view(Request $request, int $page): Response
    {
        $model = ProfilePage::query()->visible()->with('profile:id,user_id')->findOrFail($page);
        $viewer = $request->user('sanctum');

        if (! $viewer || $viewer->id !== $model->profile->user_id) {
            // Not through the model: a visit must not change updated_at.
            ProfilePage::query()->whereKey($model->id)->toBase()->increment('views_count');
        }

        return response()->noContent();
    }

    // GET /page-files/{file} : always a download with the original name.
    public function download(int $file): StreamedResponse
    {
        $document = PageFile::query()
            ->whereHas('folder.page', fn(Builder $page) => $page->visible()->where('has_file_box', true))
            ->findOrFail($file);

        return Storage::disk('local')->download($document->path, $document->name, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
