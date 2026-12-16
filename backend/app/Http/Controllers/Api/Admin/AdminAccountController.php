<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\NotificationType;
use App\Exceptions\DomainError;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SearchAccountsRequest;
use App\Http\Resources\AdminAccountResource;
use App\Models\Role;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

// Phase 8: the ADMIN finds an account, looks at it, bans it or unbans it.
// Only normal accounts: an admin account is never listed or changed here (its id = 404).
class AdminAccountController extends Controller
{
    public const PER_PAGE = 20;

    public function __construct(private NotificationService $notifications) {}

    // GET /api/v1/admin/accounts?q=&status=active|banned&page=
    // q looks in the username, the email, the phone and the names of the profiles.
    public function index(SearchAccountsRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $query = $this->normalAccounts()->withCount('profiles');

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['q'])) {
            $like = '%' . EventController::escapeLike(trim($filters['q'])) . '%';
            // The brackets (a group) matter: "status = banned AND (username LIKE .. OR email LIKE ..)".
            $query->where(function (Builder $where) use ($like) {
                $where->where('username', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('phone', 'like', $like)
                    ->orWhereHas('profiles', fn(Builder $profile) => $profile->where('display_name', 'like', $like));
            });
        }

        $accounts = $query->orderByDesc('id')->paginate(self::PER_PAGE)->withQueryString();

        return AdminAccountResource::collection($accounts);
    }

    // GET /api/v1/admin/accounts/{account} : one account with all its profile cards.
    public function show(int $account): AdminAccountResource
    {
        return new AdminAccountResource($this->findWithProfiles($account));
    }

    // POST /api/v1/admin/accounts/{account}/ban
    // The account is signed out on every device and cannot sign in again.
    public function ban(int $account): AdminAccountResource
    {
        DB::transaction(function () use ($account) {
            $user = $this->normalAccounts()->lockForUpdate()->findOrFail($account);
            if ($user->isBanned()) {
                throw new DomainError('alreadyBanned', 409, 'This account is already banned.');
            }

            // status is not fillable (a form can never change it): forceFill.
            $user->forceFill(['status' => User::STATUS_BANNED])->save();
            $user->tokens()->delete(); // every login token: signed out everywhere

            // For the whole account; the owner reads it after an unban.
            $this->notifications->sendToAccount($user, NotificationType::AccountBanned);
        });

        return new AdminAccountResource($this->findWithProfiles($account));
    }

    // POST /api/v1/admin/accounts/{account}/unban : the account can sign in again.
    public function unban(int $account): AdminAccountResource
    {
        DB::transaction(function () use ($account) {
            $user = $this->normalAccounts()->lockForUpdate()->findOrFail($account);
            if (! $user->isBanned()) {
                throw new DomainError('alreadyActive', 409, 'This account is not banned.');
            }

            $user->forceFill(['status' => User::STATUS_ACTIVE])->save();
            $this->notifications->sendToAccount($user, NotificationType::AccountUnbanned);
        });

        return new AdminAccountResource($this->findWithProfiles($account));
    }

    // The accounts with the role "user" (never the admins).
    private function normalAccounts(): Builder
    {
        return User::query()->whereHas('role', fn(Builder $role) => $role->where('name', Role::USER));
    }

    private function findWithProfiles(int $account): User
    {
        return $this->normalAccounts()
            ->withCount('profiles')
            ->with(['profiles' => fn($profiles) => $profiles->orderBy('id'), 'profiles.jobTitle.jobCategory', 'profiles.city'])
            ->findOrFail($account);
    }
}
