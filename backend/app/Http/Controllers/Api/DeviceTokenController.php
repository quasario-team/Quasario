<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\DeviceToken\DeleteDeviceTokenRequest;
use App\Http\Requests\DeviceToken\SaveDeviceTokenRequest;
use App\Models\DeviceToken;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

// Firebase push: the browser of the signed-in account saves / removes its FCM token.
class DeviceTokenController extends Controller
{
    // PUT /api/v1/me/device-token
    // The same token again only updates it. A token of another account moves to this account
    // (one browser, the last person who signed in on it).
    public function store(SaveDeviceTokenRequest $request): Response
    {
        $token = $request->validated('token');

        DeviceToken::updateOrCreate(
            ['token_hash' => DeviceToken::hashOf($token)],
            [
                'user_id' => $request->user()->id,
                'token' => $token,
                'platform' => $request->validated('platform', 'web'),
                'locale' => $request->validated('locale', 'en'),
                'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
                'last_used_at' => now(),
            ],
        );

        return response()->noContent();
    }

    // DELETE /api/v1/me/device-token (before sign out)
    public function destroy(DeleteDeviceTokenRequest $request): Response
    {
        DeviceToken::where('user_id', $request->user()->id)
            ->where('token_hash', DeviceToken::hashOf($request->validated('token')))
            ->delete();

        return response()->noContent();
    }
}
