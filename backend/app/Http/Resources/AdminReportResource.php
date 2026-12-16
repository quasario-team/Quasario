<?php

namespace App\Http\Resources;

use App\Enums\ReportTarget;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

// One report as the ADMIN sees it: who sent it, why, and WHAT was reported
// (a profile card or an event card).
// Needs the relations of AdminReportController::WITH.
class AdminReportResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $owner = $this->ownerProfile();

        return [
            'id' => $this->id,
            'target_type' => $this->target_type->value,
            'reason' => $this->reason,
            'status' => $this->status->value,
            'created_at' => $this->created_at,
            'handled_at' => $this->handled_at,
            'reporter' => ['id' => $this->reporter->id, 'username' => $this->reporter->username],
            'target' => $this->target(),
            // The profile that owns the content, and its account (to open it on the Accounts page).
            'owner' => [
                'profile_id' => $owner->id,
                'display_name' => $owner->display_name,
                'account_id' => $owner->user_id,
            ],
        ];
    }

    private function target(): mixed
    {
        return match ($this->target_type) {
            ReportTarget::Profile => new ProfileCardResource($this->profile),
            ReportTarget::Event => new EventCardResource($this->event),
        };
    }

    // The profile behind the reported content.
    private function ownerProfile()
    {
        return match ($this->target_type) {
            ReportTarget::Profile => $this->profile,
            ReportTarget::Event => $this->event->profile,
        };
    }
}
