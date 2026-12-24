<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Notification\ReadNotificationsRequest;
use App\Http\Resources\NotificationResource;
use App\Models\Notification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

// Phase 4, feature 24: my notifications.
class NotificationController extends Controller
{
    public const PER_PAGE = 20;

    // GET /api/v1/me/notifications : newest first, 20 per page, plus meta.unread_count (for the bell).
    public function index(Request $request): AnonymousResourceCollection
    {
        $unread = $this->mine($request)->where('is_read', false)->count();
        $unreadOnly = $request->boolean('unread_only');

        $notifications = $this->mine($request)
            ->when($unreadOnly, fn(Builder $query) => $query->where('is_read', false))
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE);

        return NotificationResource::collection($notifications)
            ->additional(['meta' => ['unread_count' => $unread]]);
    }

    // POST /api/v1/me/notifications/read : mark some (ids) or all (no ids) as read.
    public function read(ReadNotificationsRequest $request): Response
    {
        $ids = $request->validated('ids');

        $this->mine($request)
            ->when(! empty($ids), fn(Builder $query) => $query->whereIn('id', $ids))
            ->update(['is_read' => true]);

        return response()->noContent();
    }

    // The notifications I can see: of my ACTIVE profile, plus the ones for the whole account.
    // Another account's notifications are never in this list, so I can never read or change them.
    private function mine(Request $request): Builder
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return Notification::query()
            ->where('user_id', $request->user()->id)
            ->where(fn(Builder $query) => $query->where('profile_id', $active->id)->orWhereNull('profile_id'));
    }
}
