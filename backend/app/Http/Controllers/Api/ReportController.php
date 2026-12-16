<?php

namespace App\Http\Controllers\Api;

use App\Enums\EventStatus;
use App\Enums\ReportStatus;
use App\Enums\ReportTarget;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Report\StoreReportRequest;
use App\Models\Event;
use App\Models\Profile;
use App\Models\Report;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

// Phase 9: a signed-in account reports a page, an event or a post to the admins.
class ReportController extends Controller
{
    // POST /api/v1/reports  { target_type, target_id, reason }
    public function store(StoreReportRequest $request): JsonResponse
    {
        $user = $request->user();
        $target = ReportTarget::from($request->validated('target_type'));
        $targetId = (int) $request->validated('target_id');

        // 404 when nobody can see it; the account that owns it.
        $ownerId = $this->visibleOwnerId($target, $targetId);
        if ($ownerId === $user->id) {
            throw new DomainError('ownContent', 409, 'You cannot report your own content.');
        }

        $report = DB::transaction(function () use ($user, $target, $targetId, $request) {
            // Lock MY account row: two clicks at the same time cannot make two waiting reports.
            User::whereKey($user->id)->lockForUpdate()->first();

            $waiting = Report::where('reporter_id', $user->id)
                ->where($target->column(), $targetId)
                ->where('status', ReportStatus::Pending)
                ->exists();
            if ($waiting) {
                throw new DomainError('alreadyReported', 409, 'You already reported this, and it is waiting for an admin.');
            }

            $report = new Report(['reason' => $request->validated('reason')]);
            $report->reporter_id = $user->id;
            $report->target_type = $target;
            $report->{$target->column()} = $targetId; // e.g. $report->event_id = 7
            $report->status = ReportStatus::Pending;
            $report->save();

            return $report;
        });

        return response()->json([
            'data' => ['id' => $report->id, 'status' => $report->status->value],
        ], 201);
    }

    // Finds the content the way a VISITOR sees it, and returns the id of the account that owns it.
    // Hidden content (a banned account, an event that is not accepted, ...) = 404.
    private function visibleOwnerId(ReportTarget $target, int $id): int
    {
        // "The owner account is not banned".
        $notBanned = fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED);
        // "An accepted event of a not banned account".
        $publicEvent = fn(Builder $event) => $event
            ->where('status', EventStatus::Accepted)
            ->whereHas('profile.user', $notBanned);

        return match ($target) {
            ReportTarget::Profile => Profile::whereHas('user', $notBanned)
                ->findOrFail($id)->user_id,
            ReportTarget::Event => Event::query()->where($publicEvent)
                ->with('profile')->findOrFail($id)->profile->user_id,
        };
    }
}
