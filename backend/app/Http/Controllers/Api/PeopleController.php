<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Section\SearchPeopleRequest;
use App\Http\Resources\ProfileCardResource;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

// Phase 4, feature 27: "choose people" box of the sections editor.
class PeopleController extends Controller
{
    // A short list is enough to choose from; the user types more letters to find others.
    public const LIMIT = 10;

    // GET /api/v1/people?name=sa : profiles whose name has these letters (banned accounts hidden).
    public function index(SearchPeopleRequest $request): AnonymousResourceCollection
    {
        $words = '%' . $this->escapeLike(trim($request->validated('name'))) . '%';

        $people = Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->where('display_name', 'like', $words)
            ->with(['jobTitle.jobCategory', 'city'])
            ->orderBy('display_name')
            ->limit(self::LIMIT)
            ->get();

        return ProfileCardResource::collection($people);
    }

    // "%" and "_" typed by the user are real letters, not LIKE signs (same as the search page).
    private function escapeLike(string $text): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $text);
    }
}
