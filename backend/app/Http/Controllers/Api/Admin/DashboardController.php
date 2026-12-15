<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Category;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Dashboard reports for a date range.
 *
 * Both endpoints accept ?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD.
 * Without dates, the last 30 days (including today) are used.
 */
class DashboardController extends ApiController
{
    public function overview(Request $request): JsonResponse
    {
        [$from, $to] = $this->period($request);
        [$prevFrom, $prevTo] = $this->previousPeriod($from, $to);
        $buckets = $this->buckets($from, $to);

        $paidStatuses = [Payment::STATUS_RECEIVED, Payment::STATUS_PAID];
        $received = fn () => Payment::whereIn('status', $paidStatuses);
        $tasksInPeriod = fn () => Task::whereBetween('created_at', [$from, $to]);

        return $this->success([
            'period' => $this->periodInfo($from, $to, $prevFrom, $prevTo),
            'admin' => ['name' => $request->user()->fullName(), 'first_name' => $request->user()->first_name],
            'currency' => Setting::currency(),
            'members' => [
                'new' => User::members()->whereBetween('created_at', [$from, $to])->count(),
                'total' => User::members()->count(),
                'growth' => $this->countGrowth(User::members(), 'created_at', $from, $to, $prevFrom, $prevTo),
                'sparkline' => $this->countInBuckets($buckets, User::members()->whereBetween('created_at', [$from, $to])->pluck('created_at')),
            ],
            'companies' => [
                'new' => User::companies()->whereBetween('created_at', [$from, $to])->count(),
                'total' => User::companies()->count(),
                'pending' => User::companies()->where('approval_status', 'pending')->count(),
                'growth' => $this->countGrowth(User::companies(), 'created_at', $from, $to, $prevFrom, $prevTo),
                'sparkline' => $this->countInBuckets($buckets, User::companies()->whereBetween('created_at', [$from, $to])->pluck('created_at')),
            ],
            'tasks' => [
                'new' => $tasksInPeriod()->count(),
                'open' => $tasksInPeriod()->where('status', 'open')->count(),
                'completed' => $tasksInPeriod()->where('status', 'completed')->count(),
                'growth' => $this->countGrowth(Task::query(), 'created_at', $from, $to, $prevFrom, $prevTo),
                'sparkline' => $this->countInBuckets($buckets, $tasksInPeriod()->pluck('created_at')),
            ],
            'applications' => [
                'new' => Application::whereBetween('created_at', [$from, $to])->count(),
                'growth' => $this->countGrowth(Application::query(), 'created_at', $from, $to, $prevFrom, $prevTo),
            ],
            'finance' => [
                'gross_received' => $this->money($received()->whereBetween('received_at', [$from, $to])->sum('gross_amount')),
                'commission_revenue' => $this->money($received()->whereBetween('received_at', [$from, $to])->sum('commission_amount')),
                'payouts_completed' => $this->money(Payment::where('status', Payment::STATUS_PAID)->whereBetween('paid_at', [$from, $to])->sum('student_amount')),
                'revenue_growth' => $this->sumGrowth($received(), 'received_at', 'commission_amount', $from, $to, $prevFrom, $prevTo),
                'revenue_sparkline' => $this->sumInBuckets(
                    $buckets,
                    $received()->whereBetween('received_at', [$from, $to])->get(['received_at', 'commission_amount']),
                    'received_at',
                    'commission_amount'
                ),
            ],
            // Current workload, not limited to the selected dates.
            'todo' => [
                'pending_companies' => User::companies()->where('approval_status', 'pending')->count(),
                'payouts_waiting' => Payment::where('status', Payment::STATUS_RECEIVED)->count(),
                'open_tasks' => Task::where('status', 'open')->count(),
            ],
        ]);
    }

    public function charts(Request $request): JsonResponse
    {
        [$from, $to] = $this->period($request);
        $buckets = $this->buckets($from, $to);

        $received = Payment::whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])
            ->whereBetween('received_at', [$from, $to])->get(['gross_amount', 'commission_amount', 'received_at']);
        $payouts = Payment::where('status', Payment::STATUS_PAID)
            ->whereBetween('paid_at', [$from, $to])->get(['student_amount', 'paid_at']);
        $applications = Application::whereBetween('created_at', [$from, $to])->pluck('created_at');

        $byCategory = Category::withCount(['tasks' => fn ($q) => $q->whereBetween('created_at', [$from, $to])])
            ->orderByDesc('tasks_count')->get()->filter(fn ($c) => $c->tasks_count > 0)->values();
        $uncategorized = Task::whereNull('category_id')->whereBetween('created_at', [$from, $to])->count();

        $labels = $byCategory->pluck('name');
        $values = $byCategory->pluck('tasks_count');
        if ($uncategorized > 0) {
            $labels->push('Uncategorized');
            $values->push($uncategorized);
        }

        return $this->success([
            'period' => $this->periodInfo($from, $to),
            'labels' => array_column($buckets, 'label'),
            'financial' => [
                'gross' => $this->sumInBuckets($buckets, $received, 'received_at', 'gross_amount'),
                'commission' => $this->sumInBuckets($buckets, $received, 'received_at', 'commission_amount'),
                'payouts' => $this->sumInBuckets($buckets, $payouts, 'paid_at', 'student_amount'),
            ],
            'applications_over_time' => $this->countInBuckets($buckets, $applications),
            'tasks_by_category' => ['labels' => $labels->values(), 'values' => $values->values()],
        ]);
    }

    /* ------------------------------------------------------------------ */

    /** @return array{0: Carbon, 1: Carbon} */
    private function period(Request $request): array
    {
        $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $to = $request->filled('date_to') ? Carbon::parse($request->query('date_to'))->endOfDay() : now()->endOfDay();
        $from = $request->filled('date_from') ? Carbon::parse($request->query('date_from'))->startOfDay() : $to->copy()->subDays(29)->startOfDay();

        if ($from->gt($to)) {
            throw ValidationException::withMessages(['date_to' => ['The end date must be on or after the start date.']]);
        }
        if ($from->diffInDays($to) > 366 * 5) {
            throw ValidationException::withMessages(['date_from' => ['Please choose a period of 5 years or less.']]);
        }

        return [$from, $to];
    }

    /** The period of the same length right before the selected one (used for growth). */
    private function previousPeriod(Carbon $from, Carbon $to): array
    {
        $days = $this->days($from, $to);
        $prevTo = $from->copy()->subDay()->endOfDay();

        return [$prevTo->copy()->subDays($days - 1)->startOfDay(), $prevTo];
    }

    private function periodInfo(Carbon $from, Carbon $to, ?Carbon $prevFrom = null, ?Carbon $prevTo = null): array
    {
        return array_filter([
            'date_from' => $from->toDateString(),
            'date_to' => $to->toDateString(),
            'days' => $this->days($from, $to),
            'grouping' => $this->grouping($from, $to),
            'previous_from' => $prevFrom?->toDateString(),
            'previous_to' => $prevTo?->toDateString(),
        ], fn ($v) => $v !== null);
    }

    private function days(Carbon $from, Carbon $to): int
    {
        return (int) $from->copy()->startOfDay()->diffInDays($to->copy()->startOfDay()) + 1;
    }

    /** day for up to 31 days, week for up to 6 months, otherwise month. */
    private function grouping(Carbon $from, Carbon $to): string
    {
        $days = $this->days($from, $to);

        return $days <= 31 ? 'day' : ($days <= 183 ? 'week' : 'month');
    }

    private function buckets(Carbon $from, Carbon $to): array
    {
        $buckets = [];
        $grouping = $this->grouping($from, $to);
        $cursor = $from->copy()->startOfDay();

        while ($cursor->lte($to)) {
            $end = match ($grouping) {
                'day' => $cursor->copy()->endOfDay(),
                'week' => $cursor->copy()->addDays(6)->endOfDay(),
                default => $cursor->copy()->endOfMonth(),
            };
            if ($end->gt($to)) {
                $end = $to->copy();
            }

            $buckets[] = [
                'from' => $cursor->copy(),
                'to' => $end,
                'label' => $grouping === 'month' ? $cursor->format('M Y') : $cursor->format('M j'),
            ];
            $cursor = $end->copy()->addSecond()->startOfDay();
        }

        return $buckets;
    }

    private function money($value): string
    {
        return number_format((float) $value, 2, '.', '');
    }

    private function countGrowth($query, string $column, Carbon $from, Carbon $to, Carbon $prevFrom, Carbon $prevTo): array
    {
        $current = (clone $query)->whereBetween($column, [$from, $to])->count();
        $previous = (clone $query)->whereBetween($column, [$prevFrom, $prevTo])->count();

        return ['current' => $current, 'previous' => $previous, 'percent' => $this->percent($current, $previous)];
    }

    private function sumGrowth($query, string $dateColumn, string $sumColumn, Carbon $from, Carbon $to, Carbon $prevFrom, Carbon $prevTo): array
    {
        $current = (float) (clone $query)->whereBetween($dateColumn, [$from, $to])->sum($sumColumn);
        $previous = (float) (clone $query)->whereBetween($dateColumn, [$prevFrom, $prevTo])->sum($sumColumn);

        return ['current' => $this->money($current), 'previous' => $this->money($previous), 'percent' => $this->percent($current, $previous)];
    }

    private function percent(float $current, float $previous): ?float
    {
        if ($previous == 0.0) {
            return null;
        }

        return round(($current - $previous) / $previous * 100, 1);
    }

    private function bucketIndex(array $buckets, $date): ?int
    {
        if (! $date) {
            return null;
        }
        $date = Carbon::parse($date);
        foreach ($buckets as $i => $b) {
            if ($date->between($b['from'], $b['to'])) {
                return $i;
            }
        }

        return null;
    }

    private function countInBuckets(array $buckets, Collection $dates): array
    {
        $counts = array_fill(0, count($buckets), 0);
        foreach ($dates as $date) {
            $i = $this->bucketIndex($buckets, $date);
            if ($i !== null) {
                $counts[$i]++;
            }
        }

        return $counts;
    }

    /** Sums money per bucket in integer cents to avoid rounding drift. */
    private function sumInBuckets(array $buckets, Collection $rows, string $dateColumn, string $sumColumn): array
    {
        $cents = array_fill(0, count($buckets), 0);
        foreach ($rows as $row) {
            $i = $this->bucketIndex($buckets, $row->{$dateColumn});
            if ($i !== null) {
                $cents[$i] += (int) round(((float) $row->{$sumColumn}) * 100);
            }
        }

        return array_map(fn ($c) => round($c / 100, 2), $cents);
    }
}
