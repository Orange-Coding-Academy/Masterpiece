<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Central skill catalogue. Tasks (required_skills) and portfolios (skills) store
 * skill IDs inside JSON arrays — there is intentionally no pivot table.
 */
class Skill extends Model
{
    protected $fillable = ['name', 'slug', 'category'];

    public static function uniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name) ?: 'skill';
        $slug = $base;
        $i = 2;

        while (static::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    /**
     * Turns a JSON skills value into readable names.
     * New records store IDs ([1, 3]); older data may contain plain names (["PHP"]),
     * so both are supported.
     *
     * @param  array<int, mixed>|null  $values
     * @param  Collection<int, Skill>|null  $catalogue  pre-loaded skills keyed by id
     * @return array<int, array{id: int|null, name: string}>
     */
    public static function resolve(?array $values, ?Collection $catalogue = null): array
    {
        if (empty($values)) {
            return [];
        }

        $catalogue ??= static::query()->get(['id', 'name'])->keyBy('id');
        $resolved = [];

        foreach ($values as $value) {
            if (is_array($value)) {
                $value = $value['id'] ?? $value['name'] ?? null;
            }
            if (is_numeric($value)) {
                $skill = $catalogue->get((int) $value);
                if ($skill) {
                    $resolved[] = ['id' => $skill->id, 'name' => $skill->name];
                }
            } elseif (is_string($value) && trim($value) !== '') {
                $resolved[] = ['id' => null, 'name' => trim($value)];
            }
        }

        return $resolved;
    }

    /**
     * Counts how many tasks and portfolios reference this skill (by id, or by name for
     * older data). Checked in PHP so it works the same on MySQL and SQLite.
     *
     * @return array{tasks: int, portfolios: int}
     */
    public function referenceCounts(): array
    {
        $matches = function ($list): bool {
            foreach ((array) $list as $value) {
                if (is_array($value)) {
                    $value = $value['id'] ?? $value['name'] ?? null;
                }
                if (is_numeric($value) && (int) $value === $this->id) {
                    return true;
                }
                if (is_string($value) && ! is_numeric($value) && strcasecmp(trim($value), $this->name) === 0) {
                    return true;
                }
            }

            return false;
        };

        $tasks = 0;
        Task::query()->whereNotNull('required_skills')->select(['id', 'required_skills'])
            ->chunkById(200, function ($chunk) use (&$tasks, $matches) {
                foreach ($chunk as $task) {
                    if ($matches($task->required_skills)) {
                        $tasks++;
                    }
                }
            });

        $portfolios = 0;
        Portfolio::query()->whereNotNull('skills')->select(['id', 'skills'])
            ->chunkById(200, function ($chunk) use (&$portfolios, $matches) {
                foreach ($chunk as $portfolio) {
                    if ($matches($portfolio->skills)) {
                        $portfolios++;
                    }
                }
            });

        return ['tasks' => $tasks, 'portfolios' => $portfolios];
    }
}
