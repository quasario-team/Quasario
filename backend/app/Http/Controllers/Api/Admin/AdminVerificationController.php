<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\NotificationType;
use App\Enums\VerificationStatus;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Resources\AdminVerificationRequestResource;
use App\Models\Profile;
use App\Models\VerificationRequest;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

// Phase 6, features 51-52: an ADMIN looks at the ID photo and gives the Trust Mark, or says no.
class AdminVerificationController extends Controller
{
    // The profile card + its account + the admin who answered, loaded in a few queries.
    private const WITH = [
        'profile.jobTitle.jobCategory',
        'profile.city',
        'profile.user',
        'reviewer',
    ];

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/admin/verification-requests?status=pending|accepted|rejected
    // pending (default) = the oldest first (first come, first served); the others = the newest first.
    public function index(Request $request): AnonymousResourceCollection
    {
        // A wrong word means "pending": no error.
        $status = VerificationStatus::tryFrom((string) $request->query('status')) ?? VerificationStatus::Pending;

        $rows = VerificationRequest::where('status', $status)
            ->with(self::WITH)
            ->orderBy('id', $status === VerificationStatus::Pending ? 'asc' : 'desc')
            ->get();

        return AdminVerificationRequestResource::collection($rows);
    }

    // GET /api/v1/admin/verification-requests/{id}
    public function show(int $verificationRequest): AdminVerificationRequestResource
    {
        return new AdminVerificationRequestResource(
            VerificationRequest::with(self::WITH)->findOrFail($verificationRequest)
        );
    }

    // GET /api/v1/admin/verification-requests/{id}/image : the ID photo itself.
    // It is read from the PRIVATE disk and sent only to an admin; the browser must not keep it.
    public function image(int $verificationRequest): StreamedResponse
    {
        $row = VerificationRequest::findOrFail($verificationRequest);
        if (! Storage::disk('local')->exists($row->id_image)) {
            throw new DomainError('notFound', 404, 'The photo is missing.');
        }

        return Storage::disk('local')->response($row->id_image, null, [
            'Cache-Control' => 'no-store, private',
        ]);
    }

    // POST /api/v1/admin/verification-requests/{id}/accept : the profile gets the Trust Mark.
    public function accept(Request $request, int $verificationRequest): AdminVerificationRequestResource
    {
        $row = DB::transaction(function () use ($request, $verificationRequest) {
            $row = $this->waiting($verificationRequest);

            $row->update([
                'status' => VerificationStatus::Accepted,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);
            // is_verified is not fillable (nobody can verify himself from a form): forceFill here.
            $row->profile->forceFill(['is_verified' => true, 'verified_at' => now()])->save();

            $this->notifications->send($row->profile, NotificationType::VerificationAccepted, [
                'request_id' => $row->id,
            ]);

            return $row;
        });

        return new AdminVerificationRequestResource($row->load(self::WITH));
    }

    // POST /api/v1/admin/verification-requests/{id}/reject : no badge; the profile may try again.
    public function reject(Request $request, int $verificationRequest): AdminVerificationRequestResource
    {
        $row = DB::transaction(function () use ($request, $verificationRequest) {
            $row = $this->waiting($verificationRequest);

            $row->update([
                'status' => VerificationStatus::Rejected,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            $this->notifications->send($row->profile, NotificationType::VerificationRejected, [
                'request_id' => $row->id,
            ]);

            return $row;
        });

        return new AdminVerificationRequestResource($row->load(self::WITH));
    }

    // A request that still waits, locked so two admins cannot answer it together.
    // Not found = 404; already answered = 409 requestAnswered.
    private function waiting(int $id): VerificationRequest
    {
        $row = VerificationRequest::lockForUpdate()->with('profile')->findOrFail($id);

        if ($row->status !== VerificationStatus::Pending) {
            throw new DomainError('requestAnswered', 409, 'This request was already answered.');
        }

        return $row;
    }
}
