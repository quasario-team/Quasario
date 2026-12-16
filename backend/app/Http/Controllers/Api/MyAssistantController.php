<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\DomainError;
use App\Http\Controllers\Controller;
use App\Http\Resources\ProfileCardResource;
use App\Models\AssistantMessage;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

// The saved conversation of MY ACTIVE profile with the assistant.
class MyAssistantController extends Controller
{
    // GET /api/v1/me/assistant : the last 50 questions with their answers, the oldest first.
    public function index(Request $request): JsonResponse
    {
        $profile = $this->activeProfile($request);

        $messages = $profile->hasMany(AssistantMessage::class)
            ->orderByDesc('id')
            ->limit(AssistantMessage::HISTORY_MAX)
            ->get()
            ->reverse()
            ->values();

        // All the suggested providers in one query; a banned or deleted one is left out.
        $ids = $messages->flatMap(fn(AssistantMessage $message) => collect($message->providers ?? [])->pluck('id'))
            ->unique()
            ->values();
        $cards = Profile::whereIn('id', $ids)
            ->whereHas('user', fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED))
            ->with(['jobTitle.jobCategory', 'city'])
            ->withAvg('endorsements', 'rating')
            ->withCount('endorsements')
            ->get()
            ->keyBy('id');

        return response()->json([
            'data' => $messages->map(fn(AssistantMessage $message) => [
                'id' => $message->id,
                'question' => $message->question,
                'reply' => $message->reply,
                'job_titles' => $message->job_titles ?? [],
                'providers' => collect($message->providers ?? [])
                    ->filter(fn(array $item) => $cards->has($item['id']))
                    ->map(fn(array $item) => (new ProfileCardResource($cards[$item['id']]))->resolve($request)
                        + ['distance_km' => $item['distance_km'] ?? null])
                    ->values(),
                'created_at' => $message->created_at,
            ]),
        ]);
    }

    // DELETE /api/v1/me/assistant : start a new conversation (the old one is deleted).
    public function clear(Request $request): Response
    {
        $profile = $this->activeProfile($request);
        AssistantMessage::where('profile_id', $profile->id)->delete();

        return response()->noContent();
    }

    private function activeProfile(Request $request): Profile
    {
        $active = $request->user()->activeProfile()->first();
        if (! $active) {
            throw new DomainError('noActiveProfile', 409, 'Choose a profile first.');
        }

        return $active;
    }
}
