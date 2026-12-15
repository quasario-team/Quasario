<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Http\Resources\EndorsementResource;
use App\Models\Endorsement;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 5, feature 31: one endorsement on a page.
// Anyone can open it; only the owner of the page can delete it.
class EndorsementController extends Controller
{
    // The card of the endorser (job title + field + city) and the work pictures.
    private const DETAILS = [
        'request.endorser.jobTitle.jobCategory',
        'request.endorser.city',
        'request.images',
    ];

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/endorsements/{id} : public, no login needed.
    public function show(int $endorsement): EndorsementResource
    {
        $row = Endorsement::query()
            // The page that received it, and the person who wrote it, must not be banned.
            ->whereHas('request.requester.user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->whereHas('request.endorser.user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->with(self::DETAILS)
            ->findOrFail($endorsement);

        return new EndorsementResource($row);
    }

    // DELETE /api/v1/me/endorsements/{id} : the owner of the page removes an endorsement from it.
    // "Owner" = the page is one of the profiles of MY account (any of them, not only the active one).
    public function destroy(Request $request, int $endorsement): Response
    {
        $row = Endorsement::query()
            ->whereHas('request.requester', fn(Builder $page) => $page->where('user_id', $request->user()->id))
            ->with(['request.requester', 'request.endorser'])
            ->findOrFail($endorsement); // an endorsement on someone else's page = 404

        $askRequest = $row->request;
        $page = $askRequest->requester;

        DB::transaction(function () use ($askRequest, $page) {
            // Deleting the request deletes its endorsement and its picture rows too (cascade).
            $askRequest->delete();

            $this->notifications->send($askRequest->endorser, NotificationType::EndorsementDeleted, [
                'actor_name' => $page->display_name,
                'actor_profile_id' => $page->id,
            ]);
        });

        // The picture files go after the rows (a file cannot be "rolled back").
        Storage::disk('public')->deleteDirectory("endorsements/{$askRequest->id}");

        return response()->noContent();
    }
}
