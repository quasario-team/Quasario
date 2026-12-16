<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProfileCardResource;
use App\Models\Profile;
use App\Models\Role;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

// Phase 8: the ADMIN takes the Trust Mark (verified badge) away from ONE profile.
// The other profiles of the same account keep theirs. The owner can ask again later.
class AdminTrustMarkController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    // POST /api/v1/admin/profiles/{profile}/revoke-trust-mark
    public function revoke(int $profile): ProfileCardResource
    {
        $row = DB::transaction(function () use ($profile) {
            $row = Profile::whereHas('user.role', fn(Builder $role) => $role->where('name', Role::USER))
                ->lockForUpdate()
                ->findOrFail($profile);
            if (! $row->is_verified) {
                throw new DomainError('noTrustMark', 409, 'This profile has no Trust Mark.');
            }

            // is_verified and verified_at are not fillable: only our code changes them.
            $row->forceFill(['is_verified' => false, 'verified_at' => null])->save();
            $this->notifications->send($row, NotificationType::TrustMarkRevoked);

            return $row;
        });

        return new ProfileCardResource($row->load(['jobTitle.jobCategory', 'city']));
    }
}
