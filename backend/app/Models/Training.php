<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A training (internship) opportunity posted by a company. Trainings are unpaid.
 */
class Training extends Model
{
    public const MODES = ['onsite', 'remote', 'hybrid'];

    public const MODE_LABELS = ['onsite' => 'On-site', 'remote' => 'Remote', 'hybrid' => 'Hybrid'];

    protected $fillable = [
        'company_id', 'category_id', 'title', 'slug', 'description', 'what_you_will_learn', 'requirements',
        'skills', 'mode', 'location', 'duration_weeks', 'start_date', 'deadline', 'seats', 'status',
    ];

    protected function casts(): array
    {
        return [
            'skills' => 'array',
            'start_date' => 'date',
            'deadline' => 'date',
        ];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(User::class, 'company_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function applications(): HasMany
    {
        return $this->hasMany(TrainingApplication::class);
    }

    /**
     * Trainings students can still apply for: open, the last day to apply has not
     * passed, and the company account is active.
     */
    public function scopeAvailable(Builder $query): Builder
    {
        return $query->where('status', 'open')
            ->whereDate('deadline', '>=', now()->toDateString())
            ->whereHas('company', fn ($q) => $q->where('status', 'active'));
    }

    /** Students the company accepted (still training or finished). */
    public function takenSeats(): int
    {
        return $this->applications()->whereIn('status', ['accepted', 'completed'])->count();
    }

    public function modeLabel(): string
    {
        return self::MODE_LABELS[$this->mode] ?? ucfirst((string) $this->mode);
    }

    /** A unique address name, e.g. "frontend-internship-x7k2". */
    public static function makeSlug(string $title): string
    {
        do {
            $slug = Str::slug(Str::limit($title, 60, '')).'-'.Str::lower(Str::random(4));
        } while (self::where('slug', $slug)->exists());

        return $slug;
    }
}
