<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Assistant\AskAssistantRequest;
use App\Http\Resources\ProfileCardResource;
use App\Models\AssistantMessage;
use App\Models\JobTitle;
use App\Models\Profile;
use App\Models\User;
use App\Models\City;
use App\Services\Assistant\AssistantService;
use App\Services\Assistant\ProviderMatches;
use Illuminate\Http\JsonResponse;

class AssistantController extends Controller
{
    public function __construct(private readonly AssistantService $assistant) {}

    // POST /api/v1/assistant : no login needed.
    public function ask(AskAssistantRequest $request): JsonResponse
    {
        $latitude = $request->filled('latitude') ? (float) $request->validated('latitude') : null;
        $longitude = $request->filled('longitude') ? (float) $request->validated('longitude') : null;

        $problem = $request->validated('problem');
        $suggestion = $this->assistant->suggest($problem);
        $city = $this->assistant->city($problem);
        $matches = $this->assistant->providers($suggestion->jobTitleIds, $latitude, $longitude, $city);
        $profiles = $matches->profiles;

        // The job titles in the order the provider gave them.
        $titles = JobTitle::whereIn('id', $suggestion->jobTitleIds)->pluck('name', 'id');
        $jobTitles = collect($suggestion->jobTitleIds)
            ->filter(fn(int $id) => $titles->has($id))
            ->map(fn(int $id) => ['id' => $id, 'name' => $titles[$id]])
            ->values();

        // An English question: the English names in the sentence (the chips are translated by the front end).
        $names = preg_match('/\p{Arabic}/u', $problem) === 1
            ? $jobTitles->pluck('name')->all()
            : JobTitle::whereIn('id', $jobTitles->pluck('id'))->get()
                ->sortBy(fn(JobTitle $title) => array_search($title->id, $suggestion->jobTitleIds, true))
                ->map(fn(JobTitle $title) => filled($title->name_en) ? $title->name_en : $title->name)
                ->values()->all();

        $reply = $this->reply($problem, $suggestion->reply, $names, $matches->scope, $city);

        // A signed-in user: the question and the answer are saved in the conversation of the active profile.
        $saved = $this->save($request, $reply, $jobTitles->all(), $profiles);

        return response()->json(['data' => [
            'id' => $saved?->id,
            'question' => $request->validated('problem'),
            'reply' => $reply,
            'provider' => $suggestion->provider,
            'city' => $city ? ['id' => $city->id, 'name' => $city->name] : null,
            'scope' => $matches->scope,
            'job_titles' => $jobTitles,
            'providers' => $profiles->map(fn(Profile $profile) => (new ProfileCardResource($profile))->resolve($request)
                + ['distance_km' => $profile->distance_km])->values(),
        ]]);
    }

    // The route has no login, so the token is read here (no token = a visitor = nothing saved).
    private function save(AskAssistantRequest $request, string $reply, array $jobTitles, $profiles): ?AssistantMessage
    {
        $user = $request->user('sanctum');
        if (! $user || $user->status === User::STATUS_BANNED) {
            return null;
        }
        $profile = $user->activeProfile()->first();
        if (! $profile) {
            return null;
        }

        return $profile->hasMany(AssistantMessage::class)->create([
            'question' => $request->validated('problem'),
            'reply' => $reply,
            'job_titles' => $jobTitles,
            'providers' => $profiles->map(fn(Profile $item) => [
                'id' => $item->id,
                'distance_km' => $item->distance_km,
            ])->values()->all(),
        ]);
    }

    // In the language of the question: the needed service (the AI sentence or a standard one),
    // then where the suggested providers come from, or that there is none yet.
    // No job title fits: small talk, a general question, another topic, or a problem the assistant did not understand.
    public const ONLY_SERVICES_AR = 'أنا أساعدك فقط في إيجاد مقدّمي الخدمات، ولم أجد في رسالتك مشكلة أو خدمة. اكتب ما تحتاجه، مثلًا: «المكيف ما عم يبرد» أو «بدي مدرّس رياضيات».';
    public const ONLY_SERVICES_EN = 'I only help you find service providers, and I could not find a problem or a service in your message. Tell me what you need, for example: "my AC is not cooling" or "I need a math tutor".';

    private function reply(string $problem, ?string $aiReply, array $names, string $scope, ?City $city): string
    {
        $arabic = preg_match('/\p{Arabic}/u', $problem) === 1;

        if ($names === []) {
            return $arabic
                ? self::ONLY_SERVICES_AR
                : self::ONLY_SERVICES_EN;
        }

        $list = implode($arabic ? '، ' : ', ', $names);
        $need = $aiReply !== null && $aiReply !== ''
            ? (preg_match('/[.!؟?]$/u', $aiReply) ? $aiReply : $aiReply . '.')
            : ($arabic ? "تحتاج إلى: {$list}." : "You need: {$list}.");
        $place = $city?->name;

        $note = match ($scope) {
            ProviderMatches::IN_CITY => $arabic
                ? "هؤلاء مقدّمو خدمة في {$place} يمكنهم مساعدتك."
                : "These service providers in {$place} can help you.",
            ProviderMatches::ANYWHERE => $arabic
                ? 'هؤلاء مقدّمو خدمة يمكنهم مساعدتك.'
                : 'These service providers can help you.',
            ProviderMatches::OTHER_CITIES => $arabic
                ? "لا يوجد مقدّم لهذه الخدمة في {$place} بعد، وهؤلاء من مدن أخرى."
                : "There is no service provider for it in {$place} yet. These are in other cities.",
            ProviderMatches::RELATED => $arabic
                ? 'لا يوجد مقدّم لهذه الخدمة بعد، وهؤلاء يقدّمون خدمات قريبة منها.'
                : 'There is no service provider for it yet. These offer related services.',
            default => $arabic
                ? 'فهمت طلبك، لكن لا يوجد مقدّم لهذه الخدمة على الموقع بعد.'
                : 'There is no service provider for it yet.',
        };

        return $need . ' ' . $note;
    }
}
