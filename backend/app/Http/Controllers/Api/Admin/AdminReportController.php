<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\NotificationType;
use App\Enums\ReportStatus;
use App\Enums\ReportTarget;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SearchReportsRequest;
use App\Http\Resources\AdminReportResource;
use App\Models\Event;
use App\Support\EventPage;
use App\Models\Profile;
use App\Models\Report;
use App\Services\AccountService;
use App\Services\NotificationService;
use App\Services\ProfileService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

// Phase 9: the ADMIN reads the reports, then deletes the bad content or dismisses the report.
class AdminReportController extends Controller
{
    public const PER_PAGE = 20;

    // Everything AdminReportResource shows (the three kinds of content and their cards).
    private const WITH = [
        'reporter',
        'profile.jobTitle.jobCategory',
        'profile.city',
        'event.city',
        'event.profile',
        'event.page',
    ];

    public function __construct(
        private NotificationService $notifications,
        private ProfileService $profiles,
        private AccountService $accounts,
    ) {}

    // GET /api/v1/admin/reports?status=pending|dismissed&page=
    // pending (default) = the oldest first (a queue); dismissed = the newest first.
    public function index(SearchReportsRequest $request): AnonymousResourceCollection
    {
        $status = ReportStatus::tryFrom($request->validated('status') ?? '') ?? ReportStatus::Pending;

        $reports = Report::where('status', $status)
            ->with(self::WITH)
            ->orderBy('id', $status === ReportStatus::Pending ? 'asc' : 'desc')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return AdminReportResource::collection($reports);
    }

    // GET /api/v1/admin/reports/{report}
    public function show(int $report): AdminReportResource
    {
        return new AdminReportResource(Report::with(self::WITH)->findOrFail($report));
    }

    // POST /api/v1/admin/reports/{report}/dismiss : nothing wrong. The reporter gets a notification.
    public function dismiss(Request $request, int $report): AdminReportResource
    {
        DB::transaction(function () use ($request, $report) {
            $row = $this->waitingReport($report);

            $row->status = ReportStatus::Dismissed;
            $row->handled_by = $request->user()->id;
            $row->handled_at = now();
            $row->save();

            $this->notifications->sendToAccount($row->reporter, NotificationType::ReportDismissed, [
                'target_type' => $row->target_type->value,
                'target_name' => $this->targetName($row),
            ]);
        });

        return new AdminReportResource(Report::with(self::WITH)->findOrFail($report));
    }

    // DELETE /api/v1/admin/reports/{report}/content : the content breaks the rules, delete it.
    // The owner gets a notification; the reports of that content go with it (cascade).
    public function deleteContent(int $report): Response
    {
        // The folders / files to remove from the disk AFTER the database work succeeded.
        $files = DB::transaction(function () use ($report) {
            $row = $this->waitingReport($report);

            return match ($row->target_type) {
                ReportTarget::Event => $this->deleteEvent($row->event),
                ReportTarget::Profile => $this->deleteProfile($row->profile),
            };
        });

        foreach ($files['directories'] ?? [] as $directory) {
            Storage::disk('public')->deleteDirectory($directory);
        }
        foreach ($files['files'] ?? [] as $file) {
            Storage::disk('public')->delete($file);
        }

        return response()->noContent();
    }

    // The report, locked, only while it waits (another admin may have answered it a second ago).
    private function waitingReport(int $report): Report
    {
        $row = Report::with(self::WITH)->lockForUpdate()->findOrFail($report);
        if ($row->status !== ReportStatus::Pending) {
            throw new DomainError('reportHandled', 409, 'This report was already handled.');
        }

        return $row;
    }

    // The event and its page (cascade); its picture folders later.
    private function deleteEvent(Event $event): array
    {
        $this->notifications->send($event->profile, NotificationType::ContentDeleted, [
            'target_type' => ReportTarget::Event->value,
            'target_name' => $event->name,
        ]);
        $folders = EventPage::folders($event);
        $event->delete();

        return ['directories' => $folders];
    }

    // The profile. If it is the ONLY profile of the account, the whole account goes (ERD note):
    // an account is never left without a profile.
    private function deleteProfile(Profile $profile): array
    {
        $owner = $profile->user;
        // Its events are deleted with it (cascade): remember their picture folders.
        $folders = $profile->events()->get()->flatMap(fn($event) => EventPage::folders($event))->all();

        if ($owner->profiles()->count() <= 1) {
            $this->accounts->delete($owner); // nobody is left to read a notification

            return ['directories' => [...$folders, "profiles/{$profile->id}"]];
        }

        // For the whole account: the profile itself is gone.
        $this->notifications->sendToAccount($owner, NotificationType::ContentDeleted, [
            'target_type' => ReportTarget::Profile->value,
            'target_name' => $profile->display_name,
        ]);
        $this->profiles->delete($owner, $profile); // also removes profiles/{id} and picks a new active profile

        return ['directories' => $folders];
    }

    // A short name of the content for the notification of the reporter.
    private function targetName(Report $report): string
    {
        return match ($report->target_type) {
            ReportTarget::Profile => $report->profile->display_name,
            ReportTarget::Event => $report->event->name,
        };
    }
}
