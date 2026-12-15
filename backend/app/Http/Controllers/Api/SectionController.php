<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Enums\SectionType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Section\SaveSectionRequest;
use App\Http\Resources\SectionResource;
use App\Models\Profile;
use App\Models\Section;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

// Phase 4, feature 26: the sections of MY profile ("Our team", "Contacts").
// Members join only by accepting an invitation (R4), never from here.
class SectionController extends Controller
{
    // What the editor shows: the member cards and the invited people still waiting,
    // each with job title + field + city, loaded in a few queries.
    private const CARDS = [
        'memberProfiles.jobTitle.jobCategory',
        'memberProfiles.city',
        'pendingInvitations.invitee.jobTitle.jobCategory',
        'pendingInvitations.invitee.city',
    ];

    // Laravel gives us the NotificationService by itself (dependency injection).
    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/me/profiles/{profile}/sections : my sections, the oldest first, with members.
    public function index(Request $request, int $profile): AnonymousResourceCollection
    {
        $model = $request->user()->profiles()->findOrFail($profile);

        return SectionResource::collection(
            $model->sections()->with(self::CARDS)->orderBy('id')->get()
        );
    }

    // POST /api/v1/me/profiles/{profile}/sections : add a section (at most 10 per profile).
    public function store(SaveSectionRequest $request, int $profile): JsonResponse
    {
        $model = $request->user()->profiles()->findOrFail($profile);

        $section = DB::transaction(function () use ($request, $model) {
            // Lock the profile row: two clicks at the same time cannot pass the limit together.
            Profile::whereKey($model->id)->lockForUpdate()->first();

            if ($model->sections()->count() >= Section::MAX_PER_PROFILE) {
                throw new DomainError('sectionLimitReached', 409, 'A profile can have at most 10 sections.');
            }

            // No kind in the form -> "team" (the column cannot be empty).
            return $model->sections()->create($request->validated() + ['type' => SectionType::Team]);
        });

        return (new SectionResource($section->load(self::CARDS)))->response()->setStatusCode(201);
    }

    // PATCH /api/v1/me/profiles/{profile}/sections/{section} : change name, phone, email (and the kind if sent).
    public function update(SaveSectionRequest $request, int $profile, int $section): SectionResource
    {
        $model = $request->user()->profiles()->findOrFail($profile);
        // Looking inside THIS profile's sections: a section of another profile gives 404.
        $row = $model->sections()->findOrFail($section);

        $row->update($request->validated());

        return new SectionResource($row->load(self::CARDS));
    }

    // DELETE /api/v1/me/profiles/{profile}/sections/{section} : delete it and tell every member.
    public function destroy(Request $request, int $profile, int $section): Response
    {
        $model = $request->user()->profiles()->findOrFail($profile);
        $row = $model->sections()->with('memberProfiles')->findOrFail($section);

        // The sentence data is saved now (a snapshot): the section will not exist any more.
        $data = $this->sentenceData($model, $row);
        $members = $row->memberProfiles;

        // All or nothing: the delete and the notifications happen together.
        DB::transaction(function () use ($row, $members, $data) {
            $row->delete(); // its members and invitations go too (cascade)

            foreach ($members as $member) {
                $this->notifications->send($member, NotificationType::SectionDeleted, $data);
            }
        });

        return response()->noContent();
    }

    // DELETE /api/v1/me/profiles/{profile}/sections/{section}/members/{member} :
    // take one member out of my section ({member} = the member's profile id) and tell him.
    public function removeMember(Request $request, int $profile, int $section, int $member): Response
    {
        $model = $request->user()->profiles()->findOrFail($profile);
        $row = $model->sections()->findOrFail($section);
        // Not a member of THIS section = 404.
        $membership = $row->members()->where('member_profile_id', $member)->with('memberProfile')->firstOrFail();

        DB::transaction(function () use ($model, $row, $membership) {
            $membership->delete();
            $this->notifications->send(
                $membership->memberProfile,
                NotificationType::RemovedFromSection,
                $this->sentenceData($model, $row),
            );
        });

        return response()->noContent();
    }

    // What the notification sentence needs: who did it, and which section.
    private function sentenceData(Profile $actor, Section $section): array
    {
        return [
            'actor_name' => $actor->display_name,
            'actor_profile_id' => $actor->id,
            'section_id' => $section->id,
            'section_name' => $section->name,
        ];
    }
}
