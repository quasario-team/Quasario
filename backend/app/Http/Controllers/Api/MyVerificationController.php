<?php

namespace App\Http\Controllers\Api;

use App\Enums\VerificationStatus;
use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Requests\Verification\StoreVerificationRequest;
use App\Models\Profile;
use App\Models\VerificationRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

// Phase 6, feature 33: MY ACTIVE PROFILE asks for the Trust Mark (the verified badge)
// by sending a photo of its owner's ID card; an admin answers later (V2).
class MyVerificationController extends Controller
{
    // GET /api/v1/me/verification : is my profile verified, and where is my last request?
    public function show(Request $request): JsonResponse
    {
        return $this->state($this->activeProfile($request), 200);
    }

    // POST /api/v1/me/verification  (multipart: id_image)
    public function store(StoreVerificationRequest $request): JsonResponse
    {
        $active = $this->activeProfile($request);

        DB::transaction(function () use ($request, $active) {
            // Lock my profile row: a double click cannot send two requests together.
            $profile = Profile::whereKey($active->id)->lockForUpdate()->first();

            if ($profile->is_verified) {
                throw new DomainError('alreadyVerified', 409, 'This profile is already verified.');
            }
            // Only ONE waiting request. After a "no" from the admin, a new one is allowed.
            $waiting = $profile->verificationRequests()
                ->where('status', VerificationStatus::Pending)
                ->exists();
            if ($waiting) {
                throw new DomainError('alreadyRequested', 409, 'Your request is waiting for an admin.');
            }

            // The PRIVATE disk (storage/app/private/ids/{profile id}/): no public link exists.
            $path = $request->file('id_image')->store("ids/{$profile->id}", 'local');

            $profile->verificationRequests()->create([
                'id_image' => $path,
                'status' => VerificationStatus::Pending,
            ]);
        });

        return $this->state($active, 201);
    }

    // {is_verified, verified_at, latest_request: {id, status, created_at, reviewed_at} | null}
    // The ID photo is NEVER sent back.
    private function state(Profile $profile, int $status): JsonResponse
    {
        $profile->refresh();
        $latest = $profile->verificationRequests()->latest('id')->first();

        return response()->json(['data' => [
            'is_verified' => $profile->is_verified,
            'verified_at' => $profile->verified_at,
            'latest_request' => $latest ? [
                'id' => $latest->id,
                'status' => $latest->status,
                'created_at' => $latest->created_at,
                'reviewed_at' => $latest->reviewed_at,
            ] : null,
        ]], $status);
    }

    // The profile I am using now; without one there is nothing to verify.
    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }
}
