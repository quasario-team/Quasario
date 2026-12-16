<?php

namespace App\Services\Assistant;

// The answer of a provider: a short reply (or null) and the ids of the job titles that fit the problem.
final class AiSuggestion
{
    public const PROVIDER_AI = 'ai';
    public const PROVIDER_KEYWORDS = 'keywords';

    /** @param int[] $jobTitleIds */
    public function __construct(
        public readonly ?string $reply,
        public readonly array $jobTitleIds,
        public readonly string $provider,
    ) {}

    public function toArray(): array
    {
        return ['reply' => $this->reply, 'job_title_ids' => $this->jobTitleIds, 'provider' => $this->provider];
    }

    public static function fromArray(array $data): self
    {
        return new self($data['reply'], $data['job_title_ids'], $data['provider']);
    }
}
