<?php

namespace App\Services\Assistant;

// Always works: looks for known words of each job title inside the problem.
class KeywordAiProvider implements AiProvider
{
    public const MAX_TITLES = 3;

    // A word of 3 letters or less must be a whole word ("مي", "app"), a longer one may be inside a word ("بالمطبخ").
    private const SHORT_WORD = 3;

    // Arabic letters that can stick to the start of a word: المي، بالمي، والمي، ومي، بمي.
    private const PREFIXES = ['', 'ال', 'بال', 'وال', 'و', 'ب', 'لل'];

    // Endings cut before comparing a word of a job title name: سيارات / سيارتي / سيارة = سيار.
    private const SUFFIXES = ['اتها', 'اتهم', 'تها', 'تهم', 'اتي', 'تي', 'ات', 'ون', 'ين', 'ها', 'هم', 'ه', 'ي'];

    // Words of job title names that say nothing about the service.
    private const GENERIC = ['فني', 'اخصائي', 'خدمات', 'مكتب', 'مركز', 'محل', 'متنقل'];

    public function suggest(string $problem, array $titles): AiSuggestion
    {
        $text = self::normalize($problem);
        $tokens = array_flip(explode(' ', $text));
        $stems = array_flip(array_map(self::stem(...), array_keys($tokens)));
        $text = ' ' . $text . ' ';

        $keywords = [];
        foreach (config('assistant.keywords') as $name => $words) {
            $keywords[self::normalize($name)] = $words;
        }

        $scores = [];
        foreach ($titles as $id => $name) {
            $key = self::normalize($name);
            $words = array_unique(array_map(self::normalize(...), array_merge([$key], $keywords[$key] ?? [])));
            $score = 0;
            foreach ($words as $word) {
                if ($word !== '' && $this->contains($text, $tokens, $word)) {
                    $score++;
                }
            }
            // Each word of the title name, compared by its stem ("سيارتي" fits "غسيل سيارات").
            foreach (array_unique(array_map(self::stem(...), explode(' ', $key))) as $stem) {
                if (mb_strlen($stem) >= 3 && ! in_array($stem, self::GENERIC, true) && isset($stems[$stem])) {
                    $score++;
                }
            }
            if ($score > 0) {
                $scores[$id] = $score;
            }
        }

        // Only the titles with the best score (a leak in the kitchen = plumber, not carpenter).
        $best = $scores === [] ? 0 : max($scores);
        $ids = array_keys(array_filter($scores, fn(int $score) => $score === $best));

        return new AiSuggestion(null, array_slice($ids, 0, self::MAX_TITLES), AiSuggestion::PROVIDER_KEYWORDS);
    }

    private function contains(string $text, array $tokens, string $word): bool
    {
        if (mb_strlen($word) > self::SHORT_WORD) {
            return str_contains($text, $word);
        }

        foreach (self::PREFIXES as $prefix) {
            if (isset($tokens[$prefix . $word])) {
                return true;
            }
        }

        return false;
    }

    // The word without one start (ال، بال، و...) and one ending (ات، تي، ه...), never shorter than 3 letters.
    public static function stem(string $word): string
    {
        foreach (['بال', 'وال', 'لل', 'ال', 'وب', 'و', 'ب'] as $prefix) {
            if (str_starts_with($word, $prefix) && mb_strlen($word) - mb_strlen($prefix) >= 3) {
                $word = mb_substr($word, mb_strlen($prefix));
                break;
            }
        }
        foreach (self::SUFFIXES as $suffix) {
            if (str_ends_with($word, $suffix) && mb_strlen($word) - mb_strlen($suffix) >= 3) {
                return mb_substr($word, 0, mb_strlen($word) - mb_strlen($suffix));
            }
        }

        return $word;
    }

    // Small letters, no Arabic marks (shadda...), one form for أ إ آ / ة / ى, one space between words.
    public static function normalize(string $text): string
    {
        $text = mb_strtolower($text);
        $text = preg_replace('/[\x{064B}-\x{0652}\x{0640}]/u', '', $text);
        $text = str_replace(['أ', 'إ', 'آ', 'ة', 'ى'], ['ا', 'ا', 'ا', 'ه', 'ي'], $text);
        $text = preg_replace('/[^\p{L}\p{N}]+/u', ' ', $text);

        return trim($text);
    }
}
