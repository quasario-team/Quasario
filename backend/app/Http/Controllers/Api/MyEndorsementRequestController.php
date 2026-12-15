<?php

namespace App\Http\Controllers\Api;

use App\Enums\EndorsementStatus;
use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Endorsement\AcceptEndorsementRequest;
use App\Http\Requests\Endorsement\StoreEndorsementRequestRequest;
use App\Http\Resources\EndorsementRequestResource;
use App\Models\EndorsementRequest;
use App\Models\Profile;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

// Phase 5, feature 31: MY ACTIVE PROFILE asks another profile to endorse its work,
// sees the requests it sent and the ones that wait for its answer, and answers them.
class MyEndorsementRequestController extends Controller
{
    // Both profile cards (job title + field + city) and the pictures, loaded in a few queries.
    private const CARDS = [
        'requester.jobTitle.jobCategory',
        'requester.city',
        'endorser.jobTitle.jobCategory',
        'endorser.city',
        'images',
    ];

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/me/endorsement-requests?box=incoming|sent
    // incoming (default) = waiting for MY answer; sent = the ones I asked for (all, newest first).
    public function index(Request $request): AnonymousResourceCollection
    {
        $active = $this->activeProfile($request);
        // Anything else than "sent" means "incoming": no error for a wrong word.
        $box = $request->query('box') === 'sent' ? 'sent' : 'incoming';

        $query = $box === 'sent'
            ? EndorsementRequest::where('requester_profile_id', $active->id)->with('endorsement')
            : EndorsementRequest::where('endorser_profile_id', $active->id)
            ->where('status', EndorsementStatus::Pending);

        return EndorsementRequestResource::collection(
            $query->with(self::CARDS)->orderByDesc('id')->get()
        );
    }

    // GET /api/v1/me/endorsement-requests/{id} : one request, only for the two profiles in it.
    public function show(Request $request, int $endorsementRequest): EndorsementRequestResource
    {
        $active = $this->activeProfile($request);

        $row = EndorsementRequest::query()
            ->where(fn(Builder $query) => $query
                ->where('requester_profile_id', $active->id)
                ->orWhere('endorser_profile_id', $active->id))
            ->with([...self::CARDS, 'endorsement'])
            ->findOrFail($endorsementRequest); // someone else's request = 404

        return new EndorsementRequestResource($row);
    }

    // POST /api/v1/me/endorsement-requests  (multipart: endorser_id, message, images[])
    public function store(StoreEndorsementRequestRequest $request): JsonResponse
    {
        $active = $this->activeProfile($request);

        // The endorser must exist and its account must not be banned.
        $endorser = Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->find($request->validated('endorser_id'));
        if (! $endorser) {
            throw new DomainError('profileNotFound', 404, 'This profile does not exist.');
        }
        // A profile cannot endorse itself. (Another profile of MY account is allowed.)
        if ($endorser->id === $active->id) {
            throw new DomainError('selfSelection', 422, 'You cannot ask yourself for an endorsement.');
        }

        $row = DB::transaction(function () use ($request, $active, $endorser) {
            // Lock my profile row: a double click cannot send two requests together.
            Profile::whereKey($active->id)->lockForUpdate()->first();

            // Only ONE waiting request to the same person. After his answer, a new one is allowed.
            $waiting = $active->sentEndorsementRequests()
                ->where('endorser_profile_id', $endorser->id)
                ->where('status', EndorsementStatus::Pending)
                ->exists();
            if ($waiting) {
                throw new DomainError('alreadyRequested', 409, 'You already asked this profile. Wait for the answer.');
            }

            $row = $active->sentEndorsementRequests()->create([
                'endorser_profile_id' => $endorser->id,
                'status' => EndorsementStatus::Pending,
                'message' => $request->validated('message'),
            ]);

            // Save each picture in its own folder: storage/app/public/endorsements/{id}/
            foreach ($request->file('images') as $file) {
                $row->images()->create([
                    'image_path' => $file->store("endorsements/{$row->id}", 'public'),
                ]);
            }

            $this->notifications->send($endorser, NotificationType::EndorsementRequest, [
                'actor_name' => $active->display_name,
                'actor_profile_id' => $active->id,
                'request_id' => $row->id,
            ]);

            return $row;
        });

        return (new EndorsementRequestResource($row->load(self::CARDS)))->response()->setStatusCode(201);
    }

    // POST /api/v1/me/endorsement-requests/{id}/accept  {rating, comment}
    // I (the endorser) say yes: my stars and my comment become an endorsement on his page.
    public function accept(AcceptEndorsementRequest $request, int $endorsementRequest): Response
    {
        $active = $this->activeProfile($request);

        DB::transaction(function () use ($request, $active, $endorsementRequest) {
            $row = $this->waitingForMe($active, $endorsementRequest);

            $row->update(['status' => EndorsementStatus::Accepted, 'responded_at' => now()]);
            $row->endorsement()->create([
                'rating' => $request->validated('rating'),
                'comment' => $request->validated('comment'),
            ]);

            $this->notifications->send($row->requester, NotificationType::EndorsementAccepted, [
                'actor_name' => $active->display_name,
                'actor_profile_id' => $active->id,
                'request_id' => $row->id,
                'rating' => (int) $request->validated('rating'),
            ]);
        });

        return response()->noContent();
    }

    // POST /api/v1/me/endorsement-requests/{id}/reject : I (the endorser) say no.
    public function reject(Request $request, int $endorsementRequest): Response
    {
        $active = $this->activeProfile($request);

        DB::transaction(function () use ($active, $endorsementRequest) {
            $row = $this->waitingForMe($active, $endorsementRequest);

            $row->update(['status' => EndorsementStatus::Rejected, 'responded_at' => now()]);

            $this->notifications->send($row->requester, NotificationType::EndorsementRejected, [
                'actor_name' => $active->display_name,
                'actor_profile_id' => $active->id,
                'request_id' => $row->id,
            ]);
        });

        return response()->noContent();
    }

    // A request sent to MY active profile, locked, and not answered yet.
    // Someone else's request = 404; an answered one = 409 requestAnswered.
    private function waitingForMe(Profile $active, int $id): EndorsementRequest
    {
        $row = EndorsementRequest::query()
            ->where('endorser_profile_id', $active->id)
            ->lockForUpdate() // a double click cannot answer twice
            ->with('requester')
            ->findOrFail($id);

        if ($row->status !== EndorsementStatus::Pending) {
            throw new DomainError('requestAnswered', 409, 'This request was already answered.');
        }

        return $row;
    }

    // The profile I am using now; without one there is nothing to ask or answer.
    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }
}
