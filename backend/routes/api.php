<?php

use App\Http\Controllers\Api\AccountController;
use App\Http\Controllers\Api\Admin\AdminAccountController;
use App\Http\Controllers\Api\Admin\AdminEventController;
use App\Http\Controllers\Api\Admin\AdminLookupController;
use App\Http\Controllers\Api\Admin\AdminReportController;
use App\Http\Controllers\Api\Admin\AdminTrustMarkController;
use App\Http\Controllers\Api\Admin\AdminVerificationController;
use App\Http\Controllers\Api\AssistantController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\ConversationPinController;
use App\Http\Controllers\Api\DeviceTokenController;
use App\Http\Controllers\Api\EndorsementController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\GalleryController;
use App\Http\Controllers\Api\MyPageBlockController;
use App\Http\Controllers\Api\MyPageController;
use App\Http\Controllers\Api\MyPageFileController;
use App\Http\Controllers\Api\PublicPageController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\LookupController;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\MyAssistantController;
use App\Http\Controllers\Api\MyEndorsementRequestController;
use App\Http\Controllers\Api\MyEventController;
use App\Http\Controllers\Api\MySectionController;
use App\Http\Controllers\Api\MyVerificationController;
use App\Http\Controllers\Api\NearestProfileController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PeopleController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\PublicProfileController;
use App\Http\Controllers\Api\RegisterController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SavedProfileController;
use App\Http\Controllers\Api\SectionController;
use App\Http\Controllers\Api\SectionInvitationController;
use App\Http\Controllers\Api\SocialLinkController;
use Illuminate\Support\Facades\Route;

// Every route in this file starts with /api/v1 (see bootstrap/app.php).

// ---- public
Route::get('/lookups/registration', [LookupController::class, 'registration']);
Route::get('/lookups/names', [LookupController::class, 'names']); // phase 28
// The areas (neighbourhoods) of one city.
Route::get('/cities/{city}/areas', [LookupController::class, 'areas'])->whereNumber('city');
Route::post('/auth/register/check', [RegisterController::class, 'check'])->middleware('throttle:20,1,register-check');
Route::post('/auth/register', [RegisterController::class, 'register'])->middleware('throttle:5,1,register');
Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/auth/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:3,1,forgot-password');
Route::post('/auth/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:5,1,reset-password');

// ---- public browsing (phase 3): a visitor does not need to log in
Route::get('/profiles', [PublicProfileController::class, 'index']);
Route::get('/profiles/{profile}', [PublicProfileController::class, 'show'])->whereNumber('profile');
Route::get('/map/profiles', [PublicProfileController::class, 'map']);
// Phase 27: the pages of a profile, one page, and a file of a page's file box (a download).
Route::get('/profiles/{profile}/pages', [PublicPageController::class, 'index'])->whereNumber('profile');
Route::get('/pages/{page}', [PublicPageController::class, 'show'])->whereNumber('page');
Route::post('/pages/{page}/view', [PublicPageController::class, 'view'])->whereNumber('page')->middleware('throttle:60,1');
Route::get('/page-files/{file}', [PublicPageController::class, 'download'])->whereNumber('file');
// Phase 20: the 10 nearest providers to the visitor (the solar system of the home page).
Route::get('/nearest/profiles', [NearestProfileController::class, 'index']);

// ---- phase 12: the AI assistant (no login needed).
Route::post('/assistant', [AssistantController::class, 'ask'])->middleware('throttle:10,1,assistant');
// Phase 5: one endorsement with its work pictures (opened from the profile page).
Route::get('/endorsements/{endorsement}', [EndorsementController::class, 'show'])->whereNumber('endorsement');
// Phase 7: the accepted events (a visitor can see them).
Route::get('/events', [EventController::class, 'index']);
Route::get('/map/events', [EventController::class, 'map']);
Route::get('/events/{event}', [EventController::class, 'show'])->whereNumber('event');

// ---- logged in, not banned
Route::middleware(['auth:sanctum', 'notBanned'])->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    // Firebase push: this browser saves / removes its FCM token.
    Route::put('/me/device-token', [DeviceTokenController::class, 'store'])->middleware('throttle:20,1,device-token');
    Route::delete('/me/device-token', [DeviceTokenController::class, 'destroy']);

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
        // Phase 27: my pages (30 for a verified profile, 10 for the others).
        Route::get('/me/profiles/{profile}/pages', [MyPageController::class, 'index'])->whereNumber('profile');
        Route::post('/me/profiles/{profile}/pages', [MyPageController::class, 'store'])->whereNumber('profile');
        Route::get('/me/pages/{page}', [MyPageController::class, 'show'])->whereNumber('page');
        Route::patch('/me/pages/{page}', [MyPageController::class, 'update'])->whereNumber('page');
        Route::delete('/me/pages/{page}', [MyPageController::class, 'destroy'])->whereNumber('page');
        Route::post('/me/pages/{page}/blocks', [MyPageBlockController::class, 'store'])->whereNumber('page');
        Route::patch('/me/pages/{page}/blocks/{block}', [MyPageBlockController::class, 'update'])
            ->whereNumber(['page', 'block']);
        Route::delete('/me/pages/{page}/blocks/{block}', [MyPageBlockController::class, 'destroy'])
            ->whereNumber(['page', 'block']);
        Route::post('/me/pages/{page}/blocks/{block}/background', [MyPageBlockController::class, 'setBackground'])
            ->whereNumber(['page', 'block']);
        Route::delete('/me/pages/{page}/blocks/{block}/background', [MyPageBlockController::class, 'clearBackground'])
            ->whereNumber(['page', 'block']);
        Route::put('/me/pages/{page}/blocks/order', [MyPageBlockController::class, 'order'])->whereNumber('page');
        Route::post('/me/pages/{page}/blocks/{block}/copy', [MyPageBlockController::class, 'copy'])
            ->whereNumber(['page', 'block']);
        Route::post('/me/pages/{page}/blocks/{block}/move', [MyPageBlockController::class, 'move'])
            ->whereNumber(['page', 'block']);
        Route::post('/me/pages/{page}/blocks/{block}/items', [MyPageBlockController::class, 'storeItem'])
            ->whereNumber(['page', 'block']);
        Route::patch('/me/pages/{page}/blocks/{block}/items/{item}', [MyPageBlockController::class, 'updateItem'])
            ->whereNumber(['page', 'block', 'item']);
        Route::post('/me/pages/{page}/cover', [MyPageController::class, 'setCover']);
        Route::delete('/me/pages/{page}/cover', [MyPageController::class, 'clearCover']);
        Route::post('/me/pages/{page}/thumb', [MyPageController::class, 'setThumb']);
        Route::delete('/me/pages/{page}/thumb', [MyPageController::class, 'clearThumb']);
        Route::post('/me/pages/{page}/background', [MyPageController::class, 'setBackground']);
        Route::post('/me/pages/{page}/blocks/{block}/items/{item}/move', [MyPageBlockController::class, 'moveItem']);
        Route::delete('/me/pages/{page}/blocks/{block}/items/{item}', [MyPageBlockController::class, 'destroyItem'])
            ->whereNumber(['page', 'block', 'item']);
        Route::post('/me/pages/{page}/folders', [MyPageFileController::class, 'storeFolder'])->whereNumber('page');
        Route::patch('/me/pages/{page}/folders/{folder}', [MyPageFileController::class, 'updateFolder'])
            ->whereNumber(['page', 'folder']);
        Route::delete('/me/pages/{page}/folders/{folder}', [MyPageFileController::class, 'destroyFolder'])
            ->whereNumber(['page', 'folder']);
        Route::post('/me/pages/{page}/folders/{folder}/files', [MyPageFileController::class, 'storeFile'])
            ->whereNumber(['page', 'folder']);
        Route::delete('/me/pages/{page}/folders/{folder}/files/{file}', [MyPageFileController::class, 'destroyFile'])
            ->whereNumber(['page', 'folder', 'file']);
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
        // The page of the event (designed with the page builder).
        Route::post('/me/events/{event}/page', [MyEventController::class, 'page'])->whereNumber('event');

        // ---- phase 26: the saved conversation of my active profile with the assistant
        Route::get('/me/assistant', [MyAssistantController::class, 'index']);
        Route::delete('/me/assistant', [MyAssistantController::class, 'clear']);

        // ---- reports (phase 9): my account tells the admins about a page, an event or a post
        Route::post('/reports', [ReportController::class, 'store'])->middleware('throttle:10,1,reports');

        // ---- chat (phase 11): the conversations of my ACTIVE profile
        Route::get('/me/conversations', [ConversationController::class, 'index']);
        Route::post('/me/conversations', [ConversationController::class, 'store']);
        Route::get('/me/conversations/{conversation}', [ConversationController::class, 'show'])
            ->whereNumber('conversation');
        // Pin / unpin a conversation at the top of my list (max 5; the assistant is not counted).
        Route::put('/me/conversations/{conversation}/pin', [ConversationPinController::class, 'store'])
            ->whereNumber('conversation');
        Route::delete('/me/conversations/{conversation}/pin', [ConversationPinController::class, 'destroy'])
            ->whereNumber('conversation');
        // The messages: read (with ?after= / ?before=), send (text and / or file), download a file.
        Route::get('/me/conversations/{conversation}/messages', [MessageController::class, 'index'])
            ->whereNumber('conversation');
        Route::post('/me/conversations/{conversation}/messages', [MessageController::class, 'store'])
            ->whereNumber('conversation')->middleware('throttle:30,1,chat-send');
        Route::get('/me/messages/{message}/attachment', [MessageController::class, 'attachment'])
            ->whereNumber('message');
    });

    // ---- admin only: the Trust Mark requests (phase 6), the events (phase 7), the accounts (phase 8),
    // the reports (phase 9) and the lists of cities / job fields / job titles (phase 10)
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
        Route::get('/events/{event}/page', [AdminEventController::class, 'page'])->whereNumber('event');
        Route::post('/events/{event}/accept', [AdminEventController::class, 'accept'])->whereNumber('event');
        Route::post('/events/{event}/reject', [AdminEventController::class, 'reject'])->whereNumber('event');
        Route::delete('/events/{event}', [AdminEventController::class, 'destroy'])->whereNumber('event');

        // Phase 8: find an account, ban / unban it, take the Trust Mark from one profile.
        Route::get('/accounts', [AdminAccountController::class, 'index']);
        Route::get('/accounts/{account}', [AdminAccountController::class, 'show'])->whereNumber('account');
        Route::post('/accounts/{account}/ban', [AdminAccountController::class, 'ban'])->whereNumber('account');
        Route::post('/accounts/{account}/unban', [AdminAccountController::class, 'unban'])->whereNumber('account');
        Route::post('/profiles/{profile}/revoke-trust-mark', [AdminTrustMarkController::class, 'revoke'])
            ->whereNumber('profile');

        // Phase 9: read the reports, delete the bad content or dismiss the report.
        Route::get('/reports', [AdminReportController::class, 'index']);
        Route::get('/reports/{report}', [AdminReportController::class, 'show'])->whereNumber('report');
        Route::post('/reports/{report}/dismiss', [AdminReportController::class, 'dismiss'])->whereNumber('report');
        Route::delete('/reports/{report}/content', [AdminReportController::class, 'deleteContent'])
            ->whereNumber('report');

        // Phase 10: the lists people choose from. Something in use cannot be deleted (409 inUse).
        Route::get('/lookups', [AdminLookupController::class, 'index']);
        Route::post('/cities', [AdminLookupController::class, 'storeCity']);
        Route::patch('/cities/{city}', [AdminLookupController::class, 'updateCity'])->whereNumber('city');
        Route::delete('/cities/{city}', [AdminLookupController::class, 'destroyCity'])->whereNumber('city');
        // The areas inside a city. An area that profiles use cannot be deleted (409 inUse).
        Route::post('/cities/{city}/areas', [AdminLookupController::class, 'storeArea'])->whereNumber('city');
        Route::patch('/areas/{area}', [AdminLookupController::class, 'updateArea'])->whereNumber('area');
        Route::delete('/areas/{area}', [AdminLookupController::class, 'destroyArea'])->whereNumber('area');
        Route::post('/job-categories', [AdminLookupController::class, 'storeCategory']);
        Route::patch('/job-categories/{category}', [AdminLookupController::class, 'updateCategory'])
            ->whereNumber('category');
        Route::delete('/job-categories/{category}', [AdminLookupController::class, 'destroyCategory'])
            ->whereNumber('category');
        // Phase 17: the default card picture of a job field (upload / back to the made one).
        Route::post('/job-categories/{category}/image', [AdminLookupController::class, 'uploadCategoryImage'])
            ->whereNumber('category');
        Route::delete('/job-categories/{category}/image', [AdminLookupController::class, 'resetCategoryImage'])
            ->whereNumber('category');
        Route::post('/job-categories/{category}/job-titles', [AdminLookupController::class, 'storeTitle'])
            ->whereNumber('category');
        Route::patch('/job-titles/{title}', [AdminLookupController::class, 'updateTitle'])->whereNumber('title');
        Route::delete('/job-titles/{title}', [AdminLookupController::class, 'destroyTitle'])->whereNumber('title');
    });
});
