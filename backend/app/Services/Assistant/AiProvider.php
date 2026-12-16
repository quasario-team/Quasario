<?php

namespace App\Services\Assistant;

interface AiProvider
{
    /** @param array<int, string> $titles  job title id => name */
    public function suggest(string $problem, array $titles): AiSuggestion;
}
