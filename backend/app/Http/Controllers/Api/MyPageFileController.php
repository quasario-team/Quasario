<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Page\SaveFolderRequest;
use App\Http\Requests\Page\StorePageFileRequest;
use App\Http\Resources\PageFileResource;
use App\Http\Resources\PageFolderResource;
use App\Models\PageFolder;
use App\Models\ProfilePage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 27: the file box of a page (one per page): folders, and files inside the folders.
class MyPageFileController extends Controller
{
    // POST /me/pages/{page}/folders {name}
    public function storeFolder(SaveFolderRequest $request, int $page): JsonResponse
    {
        $model = self::pageWithBox($request, $page);

        $folder = DB::transaction(function () use ($request, $model) {
            ProfilePage::whereKey($model->id)->lockForUpdate()->first();

            if ($model->folders()->count() >= ProfilePage::MAX_FOLDERS) {
                throw new DomainError('fileBoxFull', 409, 'A file box can have at most 30 folders.');
            }

            return $model->folders()->create(['name' => $request->validated('name')]);
        });
        $model->touch();

        return (new PageFolderResource($folder->load('files')))->response()->setStatusCode(201);
    }

    // PATCH /me/pages/{page}/folders/{folder} {name}
    public function updateFolder(SaveFolderRequest $request, int $page, int $folder): PageFolderResource
    {
        $model = self::pageWithBox($request, $page);
        $box = $model->folders()->findOrFail($folder);
        $box->update(['name' => $request->validated('name')]);

        return new PageFolderResource($box->load('files'));
    }

    // DELETE /me/pages/{page}/folders/{folder} : the folder and all its files.
    public function destroyFolder(Request $request, int $page, int $folder): Response
    {
        $model = MyPageController::ownedPage($request, $page);
        $box = $model->folders()->findOrFail($folder);

        $box->delete();
        Storage::disk('local')->deleteDirectory("page-files/{$model->id}/{$box->id}");
        $model->touch();

        return response()->noContent();
    }

    // POST /me/pages/{page}/folders/{folder}/files (file)
    public function storeFile(StorePageFileRequest $request, int $page, int $folder): JsonResponse
    {
        $model = self::pageWithBox($request, $page);
        $box = $model->folders()->findOrFail($folder);
        $upload = $request->file('file');

        $file = DB::transaction(function () use ($model, $box, $upload) {
            PageFolder::whereKey($box->id)->lockForUpdate()->first();

            if ($box->files()->count() >= PageFolder::MAX_FILES) {
                throw new DomainError('folderFull', 409, 'A folder can have at most 100 files.');
            }

            return $box->files()->create([
                // Only the base name, at most 200 letters (no folders from the owner's computer).
                'name' => mb_substr(basename($upload->getClientOriginalName()), -200),
                'path' => $upload->store("page-files/{$model->id}/{$box->id}", 'local'),
                'size' => $upload->getSize(),
            ]);
        });
        $model->touch();

        return (new PageFileResource($file))->response()->setStatusCode(201);
    }

    // DELETE /me/pages/{page}/folders/{folder}/files/{file}
    public function destroyFile(Request $request, int $page, int $folder, int $file): Response
    {
        $model = MyPageController::ownedPage($request, $page);
        $document = $model->folders()->findOrFail($folder)->files()->findOrFail($file);

        $path = $document->path;
        $document->delete();
        Storage::disk('local')->delete($path);
        $model->touch();

        return response()->noContent();
    }

    // My page with its file box turned on (409 fileBoxOff when it is off).
    private static function pageWithBox(Request $request, int $page): ProfilePage
    {
        $model = MyPageController::ownedPage($request, $page);
        if (! $model->has_file_box) {
            throw new DomainError('fileBoxOff', 409, 'Turn on the file box of this page first.');
        }

        return $model;
    }
}
