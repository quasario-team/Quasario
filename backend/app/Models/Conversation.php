<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Storage;

// A conversation between TWO profiles (phase 11). profile_one_id < profile_two_id, always.
class Conversation extends Model
{
    // The two ids are set by the controller (sorted), never by the form.
    protected $fillable = ['profile_one_id', 'profile_two_id'];

    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    public function profileOne(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'profile_one_id');
    }

    public function profileTwo(): BelongsTo
    {
        return $this->belongsTo(Profile::class, 'profile_two_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    // The pins of this conversation (one per profile that pinned it).
    public function pins(): HasMany
    {
        return $this->hasMany(ConversationPin::class);
    }

    // The newest message (for the line under the name in the list).
    public function lastMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    // "Is this profile one of the two?"
    public function hasProfile(int $profileId): bool
    {
        return (int) $this->profile_one_id === $profileId || (int) $this->profile_two_id === $profileId;
    }

    // The OTHER profile of the conversation (load profileOne and profileTwo first).
    public function otherProfile(int $myProfileId): Profile
    {
        return (int) $this->profile_one_id === $myProfileId ? $this->profileTwo : $this->profileOne;
    }

    // The folder of the files of this conversation, on the PRIVATE disk: chat/{id}.
    public static function filesFolder(int $conversationId): string
    {
        return "chat/{$conversationId}";
    }

    // The ids of every conversation of these profiles (read BEFORE deleting the profiles).
    public static function idsOfProfiles(array $profileIds): array
    {
        return self::query()
            ->whereIn('profile_one_id', $profileIds)
            ->orWhereIn('profile_two_id', $profileIds)
            ->pluck('id')
            ->all();
    }

    // Deletes the file folders of these conversations (AFTER the rows are deleted).
    public static function deleteFiles(array $conversationIds): void
    {
        foreach ($conversationIds as $id) {
            Storage::disk('local')->deleteDirectory(self::filesFolder($id));
        }
    }

    // Only the conversations of this profile.
    public function scopeOfProfile(Builder $query, int $profileId): Builder
    {
        return $query->where(fn(Builder $q) => $q
            ->where('profile_one_id', $profileId)
            ->orWhere('profile_two_id', $profileId));
    }

    // Only the conversations whose OTHER profile is of a NOT banned account.
    public function scopeWithVisibleOther(Builder $query, int $profileId): Builder
    {
        $notBanned = fn(Builder $user) => $user->where('status', '!=', User::STATUS_BANNED);

        return $query->where(fn(Builder $q) => $q
            ->where(fn(Builder $one) => $one
                ->where('profile_one_id', $profileId)
                ->whereHas('profileTwo.user', $notBanned))
            ->orWhere(fn(Builder $two) => $two
                ->where('profile_two_id', $profileId)
                ->whereHas('profileOne.user', $notBanned)));
    }

    // Adds pinned_at = when THIS profile pinned the conversation (null = not pinned).
    public function scopeWithPinOf(Builder $query, int $profileId): Builder
    {
        if ($query->getQuery()->columns === null) {
            $query->select('conversations.*');
        }

        return $query->addSelect(['pinned_at' => ConversationPin::query()
            ->select('created_at')
            ->whereColumn('conversation_pins.conversation_id', 'conversations.id')
            ->where('conversation_pins.profile_id', $profileId)
            ->limit(1)]);
    }
}
