<?php

namespace App\Http\Controllers\Api;

use App\Enums\InvitationStatus;
use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Section\InviteToSectionRequest;
use App\Http\Resources\SectionInvitationResource;
use App\Models\Profile;
use App\Models\Section;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

// Phase 4, feature 27: the OWNER of a section invites people (and can take an invitation back).
class SectionInvitationController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    // POST /api/v1/me/profiles/{profile}/sections/{section}/invitations  {profile_id}
    public function store(InviteToSectionRequest $request, int $profile, int $section): JsonResponse
    {
        $owner = $request->user()->profiles()->findOrFail($profile);
        $row = $owner->sections()->findOrFail($section);

        // The invited profile must exist and its account must not be banned.
        $invitee = Profile::query()
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->find($request->validated('profile_id'));
        if (! $invitee) {
            throw new DomainError('profileNotFound', 404, 'This profile does not exist.');
        }
        // A section cannot invite the profile that owns it.
        if ($invitee->id === $owner->id) {
            throw new DomainError('selfSelection', 422, 'You cannot invite this profile to its own section.');
        }

        $invitation = DB::transaction(function () use ($owner, $row, $invitee) {
            // Lock the section row: two invitations at the same time cannot break the rules below.
            Section::whereKey($row->id)->lockForUpdate()->first();

            if ($row->members()->where('member_profile_id', $invitee->id)->exists()) {
                throw new DomainError('alreadyMember', 409, 'This profile is already in the section.');
            }
            // Only ONE waiting invitation per (section, profile) (ERD rule, checked here).
            if ($row->pendingInvitations()->where('invitee_profile_id', $invitee->id)->exists()) {
                throw new DomainError('alreadyInvited', 409, 'This profile is already invited.');
            }
            if ($row->members()->count() + $row->pendingInvitations()->count() >= Section::MAX_MEMBERS) {
                throw new DomainError('sectionFull', 409, 'A section can have at most 50 people.');
            }

            $invitation = $row->invitations()->create([
                'invitee_profile_id' => $invitee->id,
                'status' => InvitationStatus::Pending,
            ]);

            $this->notifications->send($invitee, NotificationType::SectionInvitation, [
                'actor_name' => $owner->display_name,
                'actor_profile_id' => $owner->id,
                'section_id' => $row->id,
                'section_name' => $row->name,
                'invitation_id' => $invitation->id,
            ]);

            return $invitation;
        });

        $invitation->load(['invitee.jobTitle.jobCategory', 'invitee.city']);

        return (new SectionInvitationResource($invitation))->response()->setStatusCode(201);
    }

    // DELETE /api/v1/me/profiles/{profile}/sections/{section}/invitations/{invitation} :
    // take back an invitation that is still waiting.
    public function destroy(Request $request, int $profile, int $section, int $invitation): Response
    {
        $owner = $request->user()->profiles()->findOrFail($profile);
        $row = $owner->sections()->findOrFail($section);
        // Only a waiting invitation of THIS section; an answered one gives 404.
        $row->pendingInvitations()->findOrFail($invitation)->delete();

        return response()->noContent();
    }
}
