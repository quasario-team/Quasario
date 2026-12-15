<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\Admin\AdminEventController;
use App\Http\Controllers\Api\Admin\AdminVerificationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EndorsementController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\GalleryController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\LookupController;
use App\Http\Controllers\Api\MyEndorsementRequestController;
use App\Http\Controllers\Api\MyEventController;
use App\Http\Controllers\Api\MySectionController;
use App\Http\Controllers\Api\MyVerificationController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PeopleController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\PublicProfileController;
use App\Http\Controllers\Api\RegisterController;
use App\Http\Controllers\Api\SavedProfileController;
use App\Http\Controllers\Api\SectionController;
use App\Http\Controllers\Api\SectionInvitationController;
use App\Http\Controllers\Api\SocialLinkController;
use Illuminate\Support\Facades\Route;

// Every route in this file starts with /api/v1 (see bootstrap/app.php).

// ---- public
Route::get('/lookups/registration', [LookupController::class, 'registration']);
Route::post('/auth/register/check', [RegisterController::class, 'check']);
Route::post('/auth/register', [RegisterController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
Route::post('/auth/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:3,1');
Route::post('/auth/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:5,1');

// ---- public browsing (phase 3): a visitor does not need to log in
Route::get('/profiles', [PublicProfileController::class, 'index']);
Route::get('/profiles/{profile}', [PublicProfileController::class, 'show'])->whereNumber('profile');
Route::get('/map/profiles', [PublicProfileController::class, 'map']);
// Phase 5: one endorsement with its work pictures (opened from the profile page).
Route::get('/endorsements/{endorsement}', [EndorsementController::class, 'show'])->whereNumber('endorsement');
// Phase 7: the accepted events (a visitor can see them).
Route::get('/events', [EventController::class, 'index']);
Route::get('/events/{event}', [EventController::class, 'show'])->whereNumber('event');

// ---- logged in, not banned
Route::middleware(['auth:sanctum', 'notBanned'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    Route::patch('/me/account', [AccountController::class, 'update']);
    Route::patch('/me/password', [AccountController::class, 'changePassword']);
    Route::delete('/me', [AccountController::class, 'destroy'])->middleware('notAdmin');

    // ---- profiles (phase 2). An admin has no profiles.
    Route::middleware('notAdmin')->group(function () {
        Route::get('/me/profiles', [ProfileController::class, 'index']);
        Route::post('/me/profiles', [ProfileController::class, 'store']);
        Route::patch('/me/profiles/{profile}', [ProfileController::class, 'update'])->whereNumber('profile');
        Route::delete('/me/profiles/{profile}', [ProfileController::class, 'destroy'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/activate', [ProfileController::class, 'activate'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/images', [ProfileController::class, 'images'])->whereNumber('profile');
        Route::get('/me/profiles/{profile}/links', [SocialLinkController::class, 'index'])->whereNumber('profile');
        Route::put('/me/profiles/{profile}/links', [SocialLinkController::class, 'update'])->whereNumber('profile');
        Route::get('/me/profiles/{profile}/gallery', [GalleryController::class, 'index'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/gallery', [GalleryController::class, 'store'])->whereNumber('profile');
        Route::delete('/me/profiles/{profile}/gallery/{image}', [GalleryController::class, 'destroy'])
            ->whereNumber(['profile', 'image']);
        Route::get('/me/profiles/{profile}/location', [LocationController::class, 'show'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/location', [LocationController::class, 'save'])->whereNumber('profile');
        Route::delete('/me/profiles/{profile}/location', [LocationController::class, 'destroy'])->whereNumber('profile');

        // ---- favourites (phase 3), saved by the active profile
        Route::get('/me/saved-profiles', [SavedProfileController::class, 'index']);
        Route::get('/me/saved-profiles/{profile}', [SavedProfileController::class, 'show'])->whereNumber('profile');
        Route::post('/me/saved-profiles/{profile}', [SavedProfileController::class, 'store'])->whereNumber('profile');
        Route::delete('/me/saved-profiles/{profile}', [SavedProfileController::class, 'destroy'])->whereNumber('profile');

        // ---- notifications (phase 4): of the active profile + the ones for the whole account
        Route::get('/me/notifications', [NotificationController::class, 'index']);
        Route::post('/me/notifications/read', [NotificationController::class, 'read']);

        // ---- sections (phase 4): the "Our team" / "Contacts" boxes of MY profile
        Route::get('/me/profiles/{profile}/sections', [SectionController::class, 'index'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/sections', [SectionController::class, 'store'])->whereNumber('profile');
        Route::patch('/me/profiles/{profile}/sections/{section}', [SectionController::class, 'update'])
            ->whereNumber(['profile', 'section']);
        Route::delete('/me/profiles/{profile}/sections/{section}', [SectionController::class, 'destroy'])
            ->whereNumber(['profile', 'section']);

        // ---- invitations and members (phase 4, R4). Every step sends a notification.
        Route::get('/people', [PeopleController::class, 'index']);
        // The owner: invite, take back an invitation, take a member out.
        Route::post('/me/profiles/{profile}/sections/{section}/invitations', [SectionInvitationController::class, 'store'])
            ->whereNumber(['profile', 'section']);
        Route::delete('/me/profiles/{profile}/sections/{section}/invitations/{invitation}', [SectionInvitationController::class, 'destroy'])
            ->whereNumber(['profile', 'section', 'invitation']);
        Route::delete('/me/profiles/{profile}/sections/{section}/members/{member}', [SectionController::class, 'removeMember'])
            ->whereNumber(['profile', 'section', 'member']);
        // The invited profile / the member (= my ACTIVE profile).
        Route::get('/me/section-invitations', [MySectionController::class, 'invitations']);
        Route::post('/me/section-invitations/{invitation}/accept', [MySectionController::class, 'accept'])
            ->whereNumber('invitation');
        Route::post('/me/section-invitations/{invitation}/reject', [MySectionController::class, 'reject'])
            ->whereNumber('invitation');
        Route::post('/me/sections/{section}/leave', [MySectionController::class, 'leave'])->whereNumber('section');

        // ---- endorsements (phase 5): my ACTIVE profile asks another profile to endorse its work
        Route::get('/me/endorsement-requests', [MyEndorsementRequestController::class, 'index']);
        Route::post('/me/endorsement-requests', [MyEndorsementRequestController::class, 'store']);
        Route::get('/me/endorsement-requests/{endorsementRequest}', [MyEndorsementRequestController::class, 'show'])
            ->whereNumber('endorsementRequest');
        // The endorser answers (= my ACTIVE profile is the one that was asked).
        Route::post('/me/endorsement-requests/{endorsementRequest}/accept', [MyEndorsementRequestController::class, 'accept'])
            ->whereNumber('endorsementRequest');
        Route::post('/me/endorsement-requests/{endorsementRequest}/reject', [MyEndorsementRequestController::class, 'reject'])
            ->whereNumber('endorsementRequest');
        // The owner of the page removes an endorsement from it.
        Route::delete('/me/endorsements/{endorsement}', [EndorsementController::class, 'destroy'])->whereNumber('endorsement');

        // ---- Trust Mark (phase 6): my ACTIVE profile sends a photo of the ID card to the admins
        Route::get('/me/verification', [MyVerificationController::class, 'show']);
        Route::post('/me/verification', [MyVerificationController::class, 'store']);

        // ---- events (phase 7): my ACTIVE profile, only when it is VERIFIED (else 403 notVerified)
        Route::get('/me/events', [MyEventController::class, 'index']);
        Route::post('/me/events', [MyEventController::class, 'store']);
        Route::get('/me/events/{event}', [MyEventController::class, 'show'])->whereNumber('event');
        // POST (not PATCH): PHP reads uploaded files only from a POST request.
        Route::post('/me/events/{event}', [MyEventController::class, 'update'])->whereNumber('event');
        Route::delete('/me/events/{event}', [MyEventController::class, 'destroy'])->whereNumber('event');
        Route::delete('/me/posts/{post}', [MyEventController::class, 'destroyPost'])->whereNumber('post');
    });

    // ---- admin only: the Trust Mark requests (phase 6) and the events (phase 7)
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/verification-requests', [AdminVerificationController::class, 'index']);
        Route::get('/verification-requests/{verificationRequest}', [AdminVerificationController::class, 'show'])
            ->whereNumber('verificationRequest');
        Route::get('/verification-requests/{verificationRequest}/image', [AdminVerificationController::class, 'image'])
            ->whereNumber('verificationRequest');
        Route::post('/verification-requests/{verificationRequest}/accept', [AdminVerificationController::class, 'accept'])
            ->whereNumber('verificationRequest');
        Route::post('/verification-requests/{verificationRequest}/reject', [AdminVerificationController::class, 'reject'])
            ->whereNumber('verificationRequest');

        // Phase 7: check the events before visitors see them.
        Route::get('/events', [AdminEventController::class, 'index']);
        Route::get('/events/{event}', [AdminEventController::class, 'show'])->whereNumber('event');
        Route::post('/events/{event}/accept', [AdminEventController::class, 'accept'])->whereNumber('event');
        Route::post('/events/{event}/reject', [AdminEventController::class, 'reject'])->whereNumber('event');
        Route::delete('/events/{event}', [AdminEventController::class, 'destroy'])->whereNumber('event');
    });
});
