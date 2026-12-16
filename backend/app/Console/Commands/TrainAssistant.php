<?php

namespace App\Console\Commands;

use App\Models\JobTitle;
use App\Services\Assistant\HttpAiProvider;
use App\Services\Assistant\JobTitleIndex;
use App\Services\Assistant\KeywordAiProvider;
use Illuminate\Console\Command;
use Throwable;

// Teaches the embedding model the dataset (database/data/assistant/*.json) and measures how well the assistant
// finds the right job title for the test sentences (database/data/assistant-eval.json), which are not in the dataset.
class TrainAssistant extends Command
{
    protected $signature = 'assistant:train {--no-eval : Only make the vectors} {--with-ai : Also measure the whole assistant (asks the chat model)}';

    protected $description = 'Learn the assistant dataset with the embedding model and measure its accuracy';

    public function handle(JobTitleIndex $index, KeywordAiProvider $keywords, HttpAiProvider $ai): int
    {
        if (! $index->enabled()) {
            $this->error('Set AI_EMBED_URL and AI_EMBED_MODEL first.');

            return self::FAILURE;
        }

        $rows = JobTitle::with('jobCategory')->orderBy('id')->get();
        $examples = JobTitleIndex::examples();
        $missing = $rows->reject(fn(JobTitle $title) => isset($examples[KeywordAiProvider::normalize($title->name)]))->pluck('name');
        $this->info("Dataset: {$rows->count()} job titles, " . array_sum(array_map('count', $examples)) . ' sentences.');
        if ($missing->isNotEmpty()) {
            $this->warn('Job titles without examples: ' . $missing->implode('، '));
        }

        $started = microtime(true);
        $this->info('Learned texts: ' . $index->train($rows) . ' (' . round(microtime(true) - $started, 1) . ' s).');

        if ($this->option('no-eval')) {
            return self::SUCCESS;
        }

        $tests = json_decode(file_get_contents(database_path('data/assistant-eval.json')), true);
        $ids = $rows->pluck('id', 'name');
        $titles = $rows->pluck('name', 'id')->all();
        $methods = [
            'Keywords' => fn(string $q) => $keywords->suggest($q, $titles)->jobTitleIds,
            'Embeddings, no dataset' => fn(string $q) => $index->closest($q, $rows, 1, false),
            'Embeddings + dataset' => fn(string $q) => $index->closest($q, $rows, 1),
        ];
        if ($this->option('with-ai')) {
            $methods['Whole assistant'] = fn(string $q) => array_slice($ai->suggest($q, $titles)->jobTitleIds, 0, 1);
        }

        $index->train($rows, false); // the "no dataset" vectors, made before the timing below
        $table = [];
        foreach ($methods as $method => $guess) {
            $right = 0;
            $wrong = [];
            $started = microtime(true);
            foreach ($tests as [$sentence, $expected]) {
                try {
                    $answer = $guess($sentence);
                } catch (Throwable) {
                    $answer = [];
                }
                if (($answer[0] ?? null) === $ids[$expected]) {
                    $right++;
                } else {
                    $wrong[] = $sentence . ' → ' . ($titles[$answer[0] ?? 0] ?? '-');
                }
            }
            $table[] = [$method, $right . ' / ' . count($tests), round(100 * $right / count($tests)) . '%', round((microtime(true) - $started) * 1000 / count($tests)) . ' ms'];
            if ($this->output->isVerbose()) {
                $this->line("<comment>{$method}</comment> wrong:\n  " . implode("\n  ", $wrong));
            }
        }

        $this->table(['Method', 'Right (first answer)', 'Accuracy', 'Time per sentence'], $table);

        return self::SUCCESS;
    }
}
