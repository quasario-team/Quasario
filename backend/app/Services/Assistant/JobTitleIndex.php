<?php

namespace App\Services\Assistant;

use App\Models\JobTitle;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

// Finds the job titles closest in meaning to a problem with an embedding model (bge-m3 on Ollama).
// Each title is learned from several texts: its description (Arabic name, English name, field, keywords)
// and the example sentences of the dataset (database/data/assistant/*.json). A title scores its closest text.
// The vectors are made once and saved in the file cache (php artisan assistant:train makes them ahead).
// Any failure throws.
class JobTitleIndex
{
    public function enabled(): bool
    {
        return filled(config('assistant.embeddings.url')) && filled(config('assistant.embeddings.model'));
    }

    /**
     * @param  Collection<int, JobTitle>  $titles  with jobCategory
     * @return array<int, int> the ids of the closest titles, closest first
     */
    public function closest(string $problem, Collection $titles, int $count, bool $withExamples = true): array
    {
        $scores = $this->scores($problem, $titles, $withExamples);

        return array_slice(array_keys($scores), 0, $count);
    }

    /** @return array<int, float> id => similarity, best first */
    public function scores(string $problem, Collection $titles, bool $withExamples = true): array
    {
        // A question never builds the index (about 1.5 minutes): it must be made ahead by php artisan assistant:train.
        [$owners, $packed] = $this->vectors($titles, $withExamples, false);
        $query = $this->embed([$problem], (int) config('assistant.embeddings.timeout'))[0];
        $size = count($query);

        $scores = [];
        foreach ($owners as $row => $id) {
            // One row at a time: all the rows at once would need a lot of memory.
            $vector = unpack('g*', substr($packed, $row * $size * 4, $size * 4));
            $sum = 0.0;
            for ($i = 0; $i < $size; $i++) {
                $sum += $query[$i] * $vector[$i + 1];
            }
            if (! isset($scores[$id]) || $sum > $scores[$id]) {
                $scores[$id] = $sum;
            }
        }
        arsort($scores);

        return $scores;
    }

    // Makes the vectors now (they are saved), so the first question is not slow. Returns how many texts were learned.
    public function train(Collection $titles, bool $withExamples = true): int
    {
        return count($this->vectors($titles, $withExamples, true)[0]);
    }

    /** @return array<string, string[]> job title name => example sentences */
    public static function examples(): array
    {
        $examples = [];
        foreach (glob(database_path('data/assistant/*.json')) ?: [] as $file) {
            foreach (json_decode(file_get_contents($file), true) ?: [] as $name => $sentences) {
                $examples[KeywordAiProvider::normalize($name)] = array_merge($examples[KeywordAiProvider::normalize($name)] ?? [], (array) $sentences);
            }
        }

        return $examples;
    }

    // [row => title id, the unit vectors of all the rows packed as 4-byte floats]; made again only when a text changes.
    private function vectors(Collection $titles, bool $withExamples, bool $build): array
    {
        $keywords = [];
        foreach (config('assistant.keywords') as $name => $words) {
            $keywords[KeywordAiProvider::normalize($name)] = $words;
        }
        $examples = $withExamples ? self::examples() : [];

        $owners = [];
        $texts = [];
        // Always the same order, so the same titles always find the same saved vectors.
        foreach ($titles->sortBy('id') as $title) {
            $key = KeywordAiProvider::normalize($title->name);
            $owners[] = $title->id;
            $texts[] = $title->name . ' (' . $title->name_en . ') - ' . $title->jobCategory?->name . ': '
                . implode('، ', $keywords[$key] ?? []);
            foreach ($examples[$key] ?? [] as $sentence) {
                $owners[] = $title->id;
                $texts[] = $sentence;
            }
        }

        $cacheKey = 'assistant:index:' . md5(config('assistant.embeddings.model') . json_encode([$owners, $texts]));

        // The file store: the vectors are big (thousands of rows of 1024 numbers), too big for a database row.
        if (! $build) {
            $packed = Cache::store('file')->get($cacheKey);
            if (! is_string($packed)) {
                throw new RuntimeException('The job title index is not trained: run php artisan assistant:train.');
            }

            return [$owners, $packed];
        }

        $packed = Cache::store('file')->rememberForever($cacheKey, function () use ($texts) {
            $packed = '';
            foreach (array_chunk($texts, 32) as $chunk) {
                foreach ($this->embed($chunk) as $vector) {
                    $packed .= pack('g*', ...$vector);
                }
            }

            return $packed;
        });

        return [$owners, $packed];
    }

    // Unit vectors, so the similarity is a simple dot product.
    private function embed(array $texts, int $timeout = 120): array
    {
        $vectors = Http::timeout($timeout)
            ->post(config('assistant.embeddings.url'), ['model' => config('assistant.embeddings.model'), 'input' => $texts])
            ->throw()
            ->json('embeddings');

        if (! is_array($vectors) || count($vectors) !== count($texts)) {
            throw new RuntimeException('The embedding answer is not the expected list.');
        }

        return array_map(function (array $vector) {
            $length = sqrt(array_sum(array_map(fn($value) => $value * $value, $vector))) ?: 1.0;

            return array_map(fn($value) => $value / $length, $vector);
        }, $vectors);
    }
}
