<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProfileCardResource;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

// Phase 3, feature 11: favourites. The ACTIVE profile is the one that saves,
// so each profile of the account has its own list.
class SavedProfileController extends Controller
{
    public const PER_PAGE = 12;

    // GET /api/v1/me/saved-profiles : my saved profiles as cards, the last saved first.
    public function index(Request $request): AnonymousResourceCollection
    {
        $rows = $this->activeProfile($request)->savedProfiles()
            // A saved profile whose account was banned is hidden (the row stays, in case of unban).
            ->whereHas('savedProfile.user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->with(['savedProfile.jobTitle.jobCategory', 'savedProfile.city'])
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE);

        // Each row -> the profile that was saved, shown as a card.
        return ProfileCardResource::collection($rows->through(fn($row) => $row->savedProfile));
    }

    // GET /api/v1/me/saved-profiles/{profile} : { data: { saved: true|false, own: true|false } }
    // For the button on the cover: "own" = this profile is one of MY profiles (then the page shows Edit, not Save).
    public function show(Request $request, int $profile): JsonResponse
    {
        $saved = $this->activeProfile($request)->savedProfiles()->where('saved_profile_id', $profile)->exists();
        $own = $request->user()->profiles()->whereKey($profile)->exists();

        return response()->json(['data' => ['saved' => $saved, 'own' => $own]]);
    }

    // POST /api/v1/me/saved-profiles/{profile} : save. Saving twice is not an error.
    public function store(Request $request, int $profile): Response
    {
        $active = $this->activeProfile($request);
        $target = $this->visibleProfile($profile);

        // My own profiles (any of them) are not "favourites".
        if ((int) $target->user_id === (int) $request->user()->id) {
            throw new DomainError('cannotSaveOwnProfile', 409, 'You cannot save your own profile.');
        }

        $active->savedProfiles()->firstOrCreate(['saved_profile_id' => $target->id]);

        return response()->noContent();
    }

    // DELETE /api/v1/me/saved-profiles/{profile} : remove from my favourites.
    // Removing a profile that is not saved is not an error: the result is the same.
    public function destroy(Request $request, int $profile): Response
    {
        $this->activeProfile($request)->savedProfiles()->where('saved_profile_id', $profile)->delete();

        return response()->noContent();
    }

    // The active profile of the signed-in account (every user account has one).
    // activeProfile() with brackets = a fresh question to the database every time.
    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }

    // A profile a visitor may see (not of a banned account), or 404 notFound.
    private function visibleProfile(int $id): Profile
    {
        return Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->findOrFail($id);
    }
}
