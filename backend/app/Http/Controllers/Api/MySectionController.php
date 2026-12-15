<?php

namespace App\Http\Controllers\Api;

use App\Enums\InvitationStatus;
use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Resources\ReceivedInvitationResource;
use App\Models\Profile;
use App\Models\SectionInvitation;
use App\Models\SectionMember;
use App\Services\NotificationService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

// Phase 4, features 28-29: MY ACTIVE PROFILE as the invited one or the member:
// my invitations, accept, reject, and leave a section.
class MySectionController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/me/section-invitations : the invitations waiting for my answer, newest first.
    public function invitations(Request $request): AnonymousResourceCollection
    {
        $active = $this->activeProfile($request);

        $rows = SectionInvitation::query()
            ->where('invitee_profile_id', $active->id)
            ->where('status', InvitationStatus::Pending)
            ->with(['section.profile.jobTitle.jobCategory', 'section.profile.city'])
            ->orderByDesc('id')
            ->get();

        return ReceivedInvitationResource::collection($rows);
    }

    // POST /api/v1/me/section-invitations/{invitation}/accept : yes, I join the section.
    public function accept(Request $request, int $invitation): Response
    {
        return $this->answer($request, $invitation, InvitationStatus::Accepted);
    }

    // POST /api/v1/me/section-invitations/{invitation}/reject : no, thank you.
    public function reject(Request $request, int $invitation): Response
    {
        return $this->answer($request, $invitation, InvitationStatus::Rejected);
    }

    // POST /api/v1/me/sections/{section}/leave : my active profile leaves a section it is in.
    public function leave(Request $request, int $section): Response
    {
        $active = $this->activeProfile($request);
        // Not a member of this section = 404.
        $membership = SectionMember::query()
            ->where('section_id', $section)
            ->where('member_profile_id', $active->id)
            ->with('section.profile')
            ->firstOrFail();

        DB::transaction(function () use ($active, $membership) {
            $membership->delete();
            $this->notifications->send(
                $membership->section->profile, // tell the owner of the section
                NotificationType::MemberLeft,
                $this->sentenceData($active, $membership->section),
            );
        });

        return response()->noContent();
    }

    // Accept and reject are the same steps with a different answer.
    private function answer(Request $request, int $invitation, InvitationStatus $answer): Response
    {
        $active = $this->activeProfile($request);

        DB::transaction(function () use ($active, $invitation, $answer) {
            // Only an invitation sent to MY active profile (another one gives 404).
            // The lock stops a double click from answering twice.
            $row = SectionInvitation::query()
                ->where('invitee_profile_id', $active->id)
                ->lockForUpdate()
                ->with('section.profile')
                ->findOrFail($invitation);

            if ($row->status !== InvitationStatus::Pending) {
                throw new DomainError('invitationAnswered', 409, 'This invitation was already answered.');
            }

            $row->update(['status' => $answer, 'responded_at' => now()]);

            if ($answer === InvitationStatus::Accepted) {
                // firstOrCreate: never two member rows for the same profile.
                SectionMember::firstOrCreate([
                    'section_id' => $row->section_id,
                    'member_profile_id' => $active->id,
                ]);
            }

            $this->notifications->send(
                $row->section->profile, // tell the owner of the section
                $answer === InvitationStatus::Accepted
                    ? NotificationType::InvitationAccepted
                    : NotificationType::InvitationRejected,
                $this->sentenceData($active, $row->section),
            );
        });

        return response()->noContent();
    }

    // The profile I am using now; without one there is nothing to answer.
    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }

    // What the notification sentence needs: who did it, and which section.
    private function sentenceData(Profile $actor, $section): array
    {
        return [
            'actor_name' => $actor->display_name,
            'actor_profile_id' => $actor->id,
            'section_id' => $section->id,
            'section_name' => $section->name,
        ];
    }
}
