<?php

use App\Models\JobTitle;
use App\Services\Assistant\AssistantService;
use Database\Seeders\LookupSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(LookupSeeder::class);
    config(['assistant.ai.key' => null]);
});

function assistantServiceTitle(string $name): int
{
    return JobTitle::where('name', $name)->value('id');
}

function assistantServiceAiAnswer(string $content): array
{
    return ['choices' => [['message' => ['role' => 'assistant', 'content' => $content]]]];
}

it('finds the job title from Arabic and English words', function () {
    $service = app(AssistantService::class);

    $leak = $service->suggest('عندي تسريب مي بالمطبخ');
    expect($leak->provider)->toBe('keywords')
        ->and($leak->reply)->toBeNull()
        ->and($leak->jobTitleIds)->toBe([assistantServiceTitle('سبّاك')]);

    expect($service->suggest('The light in my room does not work')->jobTitleIds)
        ->toBe([assistantServiceTitle('كهربائي')]);

    // A short word must be a whole word: "ميكانيك" is not "مي".
    expect($service->suggest('أحتاج درس ميكانيك')->jobTitleIds)
        ->toBe([assistantServiceTitle('مدرّس فيزياء')]);

    expect($service->suggest('hello there')->jobTitleIds)->toBe([]);
});

it('uses the AI when the key is set and keeps its answer for an hour', function () {
    config(['assistant.ai.key' => 'test-key']);
    $plumber = assistantServiceTitle('سبّاك');
    Http::fake(['*' => Http::response(assistantServiceAiAnswer(
        "Sure:\n{\"job_title_ids\": [{$plumber}, 99999], \"reply\": \"تحتاج سبّاكاً.\"}"
    ))]);

    $service = app(AssistantService::class);
    $first = $service->suggest('my kitchen floor is wet');
    $again = $service->suggest('My kitchen floor is wet!');

    expect($first->provider)->toBe('ai')
        ->and($first->reply)->toBe('تحتاج سبّاكاً.')
        ->and($first->jobTitleIds)->toBe([$plumber])  // 99999 does not exist
        ->and($again->provider)->toBe('ai');
    Http::assertSentCount(1);
    Http::assertSent(fn($request) => $request->hasHeader('Authorization', 'Bearer test-key'));
});

it('maps the English title names the AI answers back to the job titles', function () {
    config(['assistant.ai.key' => 'test-key']);
    $plumber = JobTitle::where('name', 'سبّاك')->first();
    $plumber->update(['name_en' => 'Plumber']);
    Http::fake(['*' => Http::response(assistantServiceAiAnswer(
        "```json\n{\"titles\": [\"{$plumber->name_en}\", \"Not a title\"], \"reply\": \"You need a plumber.\"}\n```"
    ))]);

    $answer = app(AssistantService::class)->suggest('water everywhere');

    expect($answer->provider)->toBe('ai')
        ->and($answer->jobTitleIds)->toBe([$plumber->id]);
});

it('skips the AI when the keywords and the embedding model agree', function () {
    config([
        'assistant.ai.key' => 'test-key',
        'assistant.embeddings.url' => 'http://embed.test/api/embed',
        'assistant.embeddings.model' => 'bge-m3',
    ]);
    $plumber = assistantServiceTitle('سبّاك');
    $titles = JobTitle::orderBy('id')->pluck('id', 'name')->all();
    // Every title gets its own direction (found by the name its text starts with); the problem points at the plumber.
    Http::fake(['embed.test/*' => function ($request) use ($titles, $plumber) {
        $vector = fn(int $id) => array_map(fn($other) => $other === $id ? 1.0 : 0.0, array_values($titles));

        // The dataset sentences point nowhere.
        return Http::response(['embeddings' => array_map(
            fn(string $text) => $text === 'عندي تسريب مي بالمطبخ'
                ? $vector($plumber)
                : $vector($titles[explode(' (', $text)[0]] ?? 0),
            $request['input'],
        )]);
    }, '*' => Http::response('no chat expected', 500)]);

    // A question uses the index only when it is trained ahead (php artisan assistant:train).
    app(App\Services\Assistant\JobTitleIndex::class)->train(JobTitle::with('jobCategory')->get());

    $answer = app(AssistantService::class)->suggest('عندي تسريب مي بالمطبخ');

    expect($answer->provider)->toBe('ai')
        ->and($answer->jobTitleIds)->toBe([$plumber]);
    Http::assertNotSent(fn($request) => str_contains($request->url(), 'chat'));
});

it('never builds the index during a question, and ends in the keywords when the AI is slow', function () {
    config([
        'assistant.ai.key' => 'test-key',
        'assistant.embeddings.url' => 'http://embed.test/api/embed',
        'assistant.embeddings.model' => 'bge-m3',
    ]);
    Http::fake(fn() => throw new Illuminate\Http\Client\ConnectionException('Operation timed out'));

    $answer = app(AssistantService::class)->suggest('عندي تسريب مي بالمطبخ');

    expect($answer->provider)->toBe('keywords')
        ->and($answer->jobTitleIds)->toBe([assistantServiceTitle('سبّاك')]);
    // No request with many texts: the untrained index was not built.
    Http::assertNotSent(fn($request) => count((array) ($request['input'] ?? [])) > 1);
});

it('uses the keywords when the AI answer is not JSON', function () {
    config(['assistant.ai.key' => 'test-key']);
    Http::fake(['*' => Http::response(assistantServiceAiAnswer('I think you need a plumber.'))]);

    $answer = app(AssistantService::class)->suggest('تسريب في الحمام');

    expect($answer->provider)->toBe('keywords')
        ->and($answer->jobTitleIds)->toBe([assistantServiceTitle('سبّاك')]);
});

it('uses the keywords when the AI is down or too slow', function () {
    config(['assistant.ai.key' => 'test-key']);
    Http::fake(fn() => throw new ConnectionException('Operation timed out after 15000 milliseconds'));

    expect(app(AssistantService::class)->suggest('broken door')->provider)->toBe('keywords');

    Http::fake(['*' => Http::response('Server error', 500)]);

    expect(app(AssistantService::class)->suggest('broken window')->provider)->toBe('keywords');
});

it('has example sentences in the dataset for every job title', function () {
    $examples = App\Services\Assistant\JobTitleIndex::examples();

    $missing = JobTitle::pluck('name')
        ->reject(fn(string $name) => count($examples[App\Services\Assistant\KeywordAiProvider::normalize($name)] ?? []) >= 2);

    expect($missing->all())->toBe([]);
});
