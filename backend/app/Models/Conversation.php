<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A conversation between two sides (see the migration for the details).
 * "Side" of a user in a conversation:
 *   'user'  -> the company/student saved in user_id
 *   'other' -> the user saved in other_id, or the admin team when with_admin = true
 */
class Conversation extends Model
{
    protected $fillable = [
        'user_id', 'other_id', 'with_admin', 'started_by', 'task_id', 'subject',
        'last_message_at', 'last_message_id', 'user_read_id', 'other_read_id',
    ];

    protected function casts(): array
    {
        return [
            'with_admin' => 'boolean',
            'last_message_at' => 'datetime',
            'last_message_id' => 'integer',
            'user_read_id' => 'integer',
            'other_read_id' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function other(): BelongsTo
    {
        return $this->belongsTo(User::class, 'other_id');
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class)->orderBy('created_at')->orderBy('id');
    }

    public function lastMessage()
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    /** Conversations the user can see. Admins see every admin conversation. */
    public function scopeFor(Builder $query, User $user): Builder
    {
        if ($user->isAdmin()) {
            return $query->where('with_admin', true);
        }

        return $query->where(fn ($q) => $q->where('user_id', $user->id)->orWhere('other_id', $user->id));
    }

    /** 'user' or 'other' (null when the user is not part of it). */
    public function sideOf(User $user): ?string
    {
        if ($user->isAdmin()) {
            return $this->with_admin ? 'other' : null;
        }
        if ($this->user_id === $user->id) {
            return 'user';
        }
        if (! $this->with_admin && $this->other_id === $user->id) {
            return 'other';
        }

        return null;
    }

    public function isUnreadFor(User $user): bool
    {
        $side = $this->sideOf($user);
        if (! $side || ! $this->last_message_id) {
            return false;
        }
        $readId = $side === 'user' ? $this->user_read_id : $this->other_read_id;

        return ! $readId || $readId < $this->last_message_id;
    }

    public function markReadBy(User $user): void
    {
        $side = $this->sideOf($user);
        if ($side) {
            $this->forceFill([$side.'_read_id' => $this->last_message_id])->save();
        }
    }

    /** Unread conversations count (shown next to "Messages" in the menu). */
    public static function unreadCountFor(User $user): int
    {
        $query = static::query()->for($user)->whereNotNull('last_message_id');
        $unread = fn (string $col) => fn ($q) => $q->whereNull($col)->orWhereColumn($col, '<', 'last_message_id');

        if ($user->isAdmin()) {
            return $query->where($unread('other_read_id'))->count();
        }

        return $query->where(function ($q) use ($user, $unread) {
            $q->where(fn ($a) => $a->where('user_id', $user->id)->where($unread('user_read_id')))
                ->orWhere(fn ($a) => $a->where('other_id', $user->id)->where('with_admin', false)->where($unread('other_read_id')));
        })->count();
    }

    /** Name of a person as shown in messages. */
    public static function displayName(?User $user): string
    {
        if (! $user) {
            return 'Deleted user';
        }
        if ($user->isAdmin()) {
            return 'TaskBridge admin';
        }
        if ($user->isCompany()) {
            return $user->company_name ?: $user->fullName();
        }

        return $user->fullName();
    }

    /** Short "who" card: name, role and picture. */
    public static function person(?User $user): array
    {
        return [
            'id' => $user?->id,
            'name' => static::displayName($user),
            'role' => $user?->role,
            'picture' => $user ? ($user->isCompany() ? $user->logoUrl() : $user->avatarUrl()) : null,
        ];
    }
}
