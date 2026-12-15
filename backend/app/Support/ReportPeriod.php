<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

/**
 * The date range chosen on a dashboard (?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD).
 * Without dates, the last 30 days are used.
 */
class ReportPeriod
{
    public Carbon $from;

    public Carbon $to;

    public static function fromRequest(Request $request): ReportPeriod
    {
        $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $period = new ReportPeriod();

        if ($request->filled('date_to')) {
            $period->to = Carbon::parse($request->query('date_to'))->endOfDay();
        } else {
            $period->to = now()->endOfDay();
        }

        if ($request->filled('date_from')) {
            $period->from = Carbon::parse($request->query('date_from'))->startOfDay();
        } else {
            $period->from = $period->to->copy()->subDays(29)->startOfDay();
        }

        if ($period->from->gt($period->to)) {
            throw ValidationException::withMessages(['date_to' => ['The end date must be on or after the start date.']]);
        }

        return $period;
    }

    /** Number of days in the period (both days included). */
    public function days(): int
    {
        return (int) $this->from->copy()->startOfDay()->diffInDays($this->to->copy()->startOfDay()) + 1;
    }

    /** Charts show one point per day (up to 31 days), per week (up to 6 months) or per month. */
    public function grouping(): string
    {
        if ($this->days() <= 31) {
            return 'day';
        }
        if ($this->days() <= 183) {
            return 'week';
        }

        return 'month';
    }

    /**
     * The chart points: [['from' => Carbon, 'to' => Carbon, 'label' => 'Nov 3'], ...]
     */
    public function buckets(): array
    {
        $buckets = [];
        $start = $this->from->copy();

        while ($start->lte($this->to)) {
            if ($this->grouping() === 'day') {
                $end = $start->copy()->endOfDay();
            } elseif ($this->grouping() === 'week') {
                $end = $start->copy()->addDays(6)->endOfDay();
            } else {
                $end = $start->copy()->endOfMonth();
            }

            if ($end->gt($this->to)) {
                $end = $this->to->copy();
            }

            $buckets[] = [
                'from' => $start->copy(),
                'to' => $end,
                'label' => $this->grouping() === 'month' ? $start->format('M Y') : $start->format('M j'),
            ];

            $start = $end->copy()->addSecond()->startOfDay();
        }

        return $buckets;
    }

    /** Counts how many dates fall in each chart point. */
    public function countPerBucket($dates): array
    {
        $buckets = $this->buckets();
        $counts = array_fill(0, count($buckets), 0);

        foreach ($dates as $date) {
            if (! $date) {
                continue;
            }
            $date = Carbon::parse($date);
            foreach ($buckets as $index => $bucket) {
                if ($date->between($bucket['from'], $bucket['to'])) {
                    $counts[$index]++;
                    break;
                }
            }
        }

        return $counts;
    }

    /** Adds up money per chart point. $rows is a list of [date, amount]. */
    public function sumPerBucket($rows): array
    {
        $buckets = $this->buckets();
        $cents = array_fill(0, count($buckets), 0);

        foreach ($rows as [$date, $amount]) {
            if (! $date) {
                continue;
            }
            $date = Carbon::parse($date);
            foreach ($buckets as $index => $bucket) {
                if ($date->between($bucket['from'], $bucket['to'])) {
                    $cents[$index] += (int) round(((float) $amount) * 100);
                    break;
                }
            }
        }

        // Back from cents to normal amounts (e.g. 1250 -> 12.5)
        return array_map(fn ($value) => round($value / 100, 2), $cents);
    }

    public function toArray(): array
    {
        return [
            'date_from' => $this->from->toDateString(),
            'date_to' => $this->to->toDateString(),
            'days' => $this->days(),
            'grouping' => $this->grouping(),
        ];
    }
}
