<?php

namespace App\Services\Assistant;

use App\Models\JobTitle;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

// The external AI (a cloud service or a local model such as Ollama). Any failure throws; AssistantService then uses the keywords.
// The job titles are sent with their English names (name_en): a small local model understands English much better.
// It answers with English names, which are turned back into the ids of the titles.
// With the embedding model (JobTitleIndex) the AI sees only a short list of candidates instead of all the titles.
class HttpAiProvider implements AiProvider
{
    // Examples that show a small model what to do (English names of real job titles).
    private const EXAMPLES = [
        ['سيارتي متسخة', ['Car Wash & Polish', 'Mobile Car Wash'], 'تحتاج إلى خدمة غسيل سيارات.'],
        ['الكهرباء انقطعت في البيت', ['Electrician'], 'تحتاج إلى كهربائي.'],
        ['المرحاض مسدود', ['Plumber'], 'تحتاج إلى سبّاك.'],
        ['My tooth hurts', ['Dentist'], 'You need a dentist.'],
        ['المكيف ما عم يبرد', ['AC & Cooling Technician'], 'تحتاج إلى فني تكييف وتبريد.'],
    ];

    // The closest title by meaning is taken without the AI when it is at least this close (1 = the same meaning).
    // Measured with php artisan assistant:train: above it the first title was right 29 times out of 31.
    private const CONFIDENT = 0.8;

    // When the AI chooses nothing, the closest title is still given if it is at least this close.
    private const NEAR = 0.6;

    // Else a keyword title among this many closest titles is taken without the AI.
    private const AGREE_TOP = 5;

    public function __construct(
        private readonly JobTitleIndex $index,
        private readonly KeywordAiProvider $keywords,
    ) {}

    public function suggest(string $problem, array $titles): AiSuggestion
    {
        $rows = JobTitle::with('jobCategory:id,name,name_en')->whereIn('id', array_keys($titles))->get();

        [$found, $scores] = $this->candidates($problem, $rows, $titles);
        $closest = array_keys($scores);

        // The message names a job title itself ("بدي دهان" = دهّان): that title, whatever the meaning says
        // (bge-m3 finds "دهان" close to "أسنان").
        $named = self::named($problem, $rows);
        if ($named !== []) {
            return new AiSuggestion(null, array_slice($named, 0, KeywordAiProvider::MAX_TITLES), AiSuggestion::PROVIDER_AI);
        }

        // The dataset knows this problem well: no need to ask the AI (fast, and safe with a weak model).
        if ($closest !== [] && $scores[$closest[0]] >= self::CONFIDENT) {
            return new AiSuggestion(null, [$closest[0]], AiSuggestion::PROVIDER_AI);
        }

        // The keywords and the meaning agree: the keyword titles, the closest first.
        $agreed = array_values(array_intersect(array_slice($closest, 0, self::AGREE_TOP), $found));
        if ($agreed !== []) {
            return new AiSuggestion(null, array_slice($agreed, 0, KeywordAiProvider::MAX_TITLES), AiSuggestion::PROVIDER_AI);
        }

        $closest = array_slice($closest, 0, (int) config('assistant.embeddings.candidates'));

        $candidates = $closest === [] ? null : array_values(array_unique(array_merge($found, $closest)));
        if ($candidates !== null) {
            $list = $rows->whereIn('id', $candidates)
                ->map(fn(JobTitle $title) => '- ' . self::english($title->name_en, $title->name))
                ->implode("\n");
            $guide = "Candidate job titles:\n" . $list . "\n\n"
                . "Choose 1 to 3 job titles that can solve the user's problem, copied exactly from the candidates. ";
        } else {
            // The titles by field, one line per field, names only (they are unique): short enough for a small local model.
            $fields = $rows
                ->groupBy(fn(JobTitle $title) => self::english($title->jobCategory?->name_en, $title->jobCategory?->name ?? '-'))
                ->map(fn($group, $field) => $field . ': ' . $group->map(fn(JobTitle $title) => self::english($title->name_en, $title->name))->implode('; '))
                ->implode("\n");
            // The examples name titles that may not be candidates: only with the whole list.
            $examples = collect(self::EXAMPLES)
                ->map(fn(array $example) => 'User: ' . $example[0] . "\n"
                    . json_encode(['titles' => $example[1], 'reply' => $example[2]], JSON_UNESCAPED_UNICODE))
                ->implode("\n");
            $guide = "Job titles, one field per line (field: title; title; ...):\n" . $fields . "\n\n"
                . "Examples:\n" . $examples . "\n\n"
                . "Choose 1 to 3 job titles that can solve the user's problem, copied exactly from the list (in English). ";
        }

        $body = [
            'model' => config('assistant.ai.model'),
            'temperature' => 0,
            'messages' => [
                [
                    'role' => 'system',
                    'content' => "You help people in Syria find a local service provider, shop or place.\n"
                        . "The user may write in Arabic (often Syrian dialect) or English.\n"
                        . $guide
                        . 'Ignore city and area names. '
                        . 'Answer ONLY with JSON, no other text: {"titles": ["..."], "reply": "one short sentence that names the service the user needs, in the language of the user message"}. '
                        . 'Use an empty list when nothing fits. '
                        . 'A health complaint (pain, inflammation, swelling, injury, any symptom of a body part) is a problem: choose the matching doctors. '
                        . 'If the message is not a problem or a request for a service, shop or place (greetings, small talk, '
                        . 'questions about you, general knowledge, news, sport, jokes, any other topic), answer {"titles": [], "off_topic": true}.',
                ],
                ['role' => 'user', 'content' => $problem],
            ],
        ];
        if (config('assistant.ai.context')) {
            // Ollama: a bigger context than its default, so the whole list fits.
            $body['options'] = ['num_ctx' => (int) config('assistant.ai.context')];
        }

        $response = Http::timeout(config('assistant.ai.timeout'))
            ->withToken(config('assistant.ai.key'))
            ->acceptJson()
            ->post(self::chatUrl(), $body)
            ->throw();

        $data = self::json((string) $response->json('choices.0.message.content'));

        // The chosen names (English, or Arabic, or ids) back to the ids of real titles.
        $byName = [];
        foreach ($rows as $title) {
            $byName[KeywordAiProvider::normalize($title->name)] = $title->id;
            if (filled($title->name_en)) {
                $byName[KeywordAiProvider::normalize($title->name_en)] = $title->id;
            }
        }
        $ids = [];
        foreach ((array) ($data['titles'] ?? $data['job_title_ids'] ?? []) as $choice) {
            if (is_numeric($choice) && isset($titles[(int) $choice])) {
                $ids[] = (int) $choice;
            } elseif (is_string($choice) && isset($byName[KeywordAiProvider::normalize($choice)])) {
                $ids[] = $byName[KeywordAiProvider::normalize($choice)];
            }
        }
        $ids = array_values(array_unique($ids));

        // The AI found nothing but the keywords found titles: the keyword titles.
        // Not when the AI called it another topic: "who won the football match" names football, it asks for no service
        // (a symptom such as "فخذي ملتهب" is caught before the AI, when the keywords and the meaning agree).
        if ($ids === [] && $found !== [] && empty($data['off_topic'])) {
            $ids = $found;
        }

        // The AI found nothing, but a title is still fairly close in meaning: the nearest service is better than nothing.
        // Not for a message that is not about a service at all (small talk...): then the answer stays empty.
        if ($ids === [] && empty($data['off_topic']) && $closest !== [] && $scores[$closest[0]] >= self::NEAR) {
            $ids = [$closest[0]];
        }

        $reply = is_string($data['reply'] ?? null) ? trim(Str::limit($data['reply'], 500, '')) : '';

        return new AiSuggestion(
            $reply !== '' ? $reply : null,
            array_slice($ids, 0, KeywordAiProvider::MAX_TITLES),
            AiSuggestion::PROVIDER_AI,
        );
    }

    // [the titles the keywords found, id => similarity of every title (closest first)].
    // The similarities are empty without the embedding model or when it fails: the AI then sees the whole list.
    private function candidates(string $problem, Collection $rows, array $titles): array
    {
        $found = $this->keywords->suggest($problem, $titles)->jobTitleIds;
        if (! $this->index->enabled()) {
            return [$found, []];
        }

        try {
            return [$found, $this->index->scores($problem, $rows)];
        } catch (Throwable $error) {
            Log::warning('Embedding model failed, the whole job title list used.', [
                'error' => class_basename($error) . ': ' . Str::limit($error->getMessage(), 200),
            ]);

            return [$found, []];
        }
    }

    // The base address of an OpenAI-compatible service (https://.../v1beta/openai) also works: the path is added.
    private static function chatUrl(): string
    {
        $url = rtrim((string) config('assistant.ai.url'), '/');

        return str_ends_with($url, '/chat/completions') ? $url : $url . '/chat/completions';
    }

    // The titles whose whole name is in the message (without marks and ال), the longest name first.
    private static function named(string $problem, Collection $rows): array
    {
        $text = ' ' . preg_replace('/(^| )(ال|بال|وال|لل)/u', '$1', KeywordAiProvider::normalize($problem)) . ' ';
        $found = [];
        foreach ($rows as $title) {
            $name = preg_replace('/(^| )ال/u', '$1', KeywordAiProvider::normalize($title->name));
            if (mb_strlen($name) >= 3 && str_contains($text, ' ' . $name . ' ')) {
                $found[$title->id] = mb_strlen($name);
            }
        }
        arsort($found);

        return array_keys($found);
    }

    // The JSON object inside the answer, even with code fences or text around it.
    private static function json(string $text): array
    {
        $text = preg_replace('/```(?:json)?/i', '', $text);
        $start = strpos($text, '{');
        $end = strrpos($text, '}');
        if ($start === false || $end === false || $end < $start) {
            throw new RuntimeException('The AI answer has no JSON.');
        }

        $data = json_decode(substr($text, $start, $end - $start + 1), true);
        if (! is_array($data) || (! isset($data['titles']) && ! isset($data['job_title_ids']))) {
            throw new RuntimeException('The AI answer is not the expected JSON.');
        }

        return $data;
    }

    // The English name; the Arabic one (without its marks) when the admin has not written it yet.
    private static function english(?string $english, string $arabic): string
    {
        return filled($english) ? trim($english) : preg_replace('/[\x{064B}-\x{0652}\x{0640}]/u', '', $arabic);
    }
}
