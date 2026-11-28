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

/**
 * Overview page: KPIs, chart datasets and recent activity — all computed from real records.
 */
class DashboardController extends ApiController
{
    public function overview(Request $request): JsonResponse
    {
        $thisMonth = now()->startOfMonth();
        $lastMonth = now()->subMonthNoOverflow()->startOfMonth();

        $members = User::members();
        $companies = User::companies();

        $receivedStatuses = [Payment::STATUS_RECEIVED, Payment::STATUS_PAID];

        $data = [
            'admin' => ['name' => $request->user()->fullName(), 'first_name' => $request->user()->first_name],
            'currency' => Setting::currency(),
            'members' => [
                'total' => (clone $members)->count(),
                'active' => (clone $members)->where('status', 'active')->count(),
                'suspended' => (clone $members)->where('status', 'suspended')->count(),
                'new_this_month' => (clone $members)->where('created_at', '>=', $thisMonth)->count(),
                'growth' => $this->growth((clone $members), 'created_at', $thisMonth, $lastMonth),
                'sparkline' => $this->monthlyCounts((clone $members), 'created_at'),
            ],
            'companies' => [
                'total' => (clone $companies)->count(),
                'active_approved' => (clone $companies)->where('status', 'active')->where('approval_status', 'approved')->count(),
                'pending' => (clone $companies)->where('approval_status', 'pending')->count(),
                'rejected' => (clone $companies)->where('approval_status', 'rejected')->count(),
                'suspended' => (clone $companies)->where('status', 'suspended')->count(),
                'growth' => $this->growth((clone $companies), 'created_at', $thisMonth, $lastMonth),
                'sparkline' => $this->monthlyCounts((clone $companies), 'created_at'),
            ],
            'tasks' => [
                'total' => Task::count(),
                'open' => Task::where('status', 'open')->count(),
                'in_progress' => Task::where('status', 'in_progress')->count(),
                'completed' => Task::where('status', 'completed')->count(),
                'growth' => $this->growth(Task::query(), 'created_at', $thisMonth, $lastMonth),
                'sparkline' => $this->monthlyCounts(Task::query(), 'created_at'),
            ],
            'applications' => [
                'total' => Application::count(),
                'pending' => Application::where('status', 'pending')->count(),
                'growth' => $this->growth(Application::query(), 'created_at', $thisMonth, $lastMonth),
                'sparkline' => $this->monthlyCounts(Application::query(), 'created_at'),
            ],
            'finance' => [
                // Transaction volume: everything companies have actually paid.
                'gross_received' => $this->money(Payment::whereIn('status', $receivedStatuses)->sum('gross_amount')),
                // Platform revenue is ONLY the commission part.
                'commission_revenue' => $this->money(Payment::whereIn('status', $receivedStatuses)->sum('commission_amount')),
                'outstanding_payouts' => $this->money(Payment::where('status', Payment::STATUS_RECEIVED)->sum('student_amount')),
                'outstanding_payouts_count' => Payment::where('status', Payment::STATUS_RECEIVED)->count(),
                'payouts_completed' => $this->money(Payment::where('status', Payment::STATUS_PAID)->sum('student_amount')),
                'pending_company_payments' => $this->money(Payment::where('status', Payment::STATUS_PENDING)->sum('gross_amount')),
                'revenue_growth' => $this->sumGrowth(
                    Payment::whereIn('status', $receivedStatuses), 'received_at', 'commission_amount', $thisMonth, $lastMonth
                ),
                'revenue_sparkline' => $this->monthlySums(Payment::whereIn('status', $receivedStatuses), 'received_at', 'commission_amount'),
            ],
            'pending_companies' => User::companies()
                ->where('approval_status', 'pending')
                ->latest()
                ->limit(5)
                ->get()
                ->map(fn (User $c) => [
                    'id' => $c->id,
                    'company_name' => $c->company_name ?: $c->name,
                    'industry' => $c->company_industry,
                    'logo_url' => $c->logoUrl(),
                    'approval_status' => $c->approval_status,
                    'created_at' => $this->iso($c->created_at),
                ]),
        ];

        return $this->success($data);
    }

    public function charts(Request $request): JsonResponse
    {
        $range = in_array($request->query('range'), ['7d', '30d', '90d', 'year'], true) ? $request->query('range') : '30d';
        $buckets = $this->buckets($range);
        $start = $buckets[0]['from'];
        $labels = array_column($buckets, 'label');

        $received = Payment::whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])
            ->where('received_at', '>=', $start)->get(['gross_amount', 'commission_amount', 'received_at']);
        $payouts = Payment::where('status', Payment::STATUS_PAID)
            ->where('paid_at', '>=', $start)->get(['student_amount', 'paid_at']);

        $newMembers = User::members()->where('created_at', '>=', $start)->pluck('created_at');
        $newCompanies = User::companies()->where('created_at', '>=', $start)->pluck('created_at');
        $newApplications = Application::where('created_at', '>=', $start)->pluck('created_at');

        $taskStatus = Task::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');
        $statusOrder = array_values(array_filter(Task::STATUSES, fn ($s) => isset($taskStatus[$s])));

        $byCategory = Category::withCount('tasks')->orderByDesc('tasks_count')->get()->filter(fn ($c) => $c->tasks_count > 0);
        $uncategorized = Task::whereNull('category_id')->count();

        $applicationStatus = Application::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return $this->success([
            'range' => $range,
            'labels' => $labels,
            'financial' => [
                'gross' => $this->sumInBuckets($buckets, $received, 'received_at', 'gross_amount'),
                'commission' => $this->sumInBuckets($buckets, $received, 'received_at', 'commission_amount'),
                'payouts' => $this->sumInBuckets($buckets, $payouts, 'paid_at', 'student_amount'),
            ],
            'user_growth' => [
                'members' => $this->countInBuckets($buckets, $newMembers),
                'companies' => $this->countInBuckets($buckets, $newCompanies),
            ],
            'applications_over_time' => $this->countInBuckets($buckets, $newApplications),
            'task_status' => [
                'labels' => $statusOrder,
                'values' => array_map(fn ($s) => (int) $taskStatus[$s], $statusOrder),
            ],
            'tasks_by_category' => [
                'labels' => $byCategory->pluck('name')->when($uncategorized > 0, fn ($c) => $c->push('Uncategorized'))->values(),
                'values' => $byCategory->pluck('tasks_count')->when($uncategorized > 0, fn ($c) => $c->push($uncategorized))->values(),
            ],
            'application_status' => [
                'labels' => array_keys($applicationStatus->all()),
                'values' => array_map('intval', array_values($applicationStatus->all())),
            ],
            'company_approvals' => [
                'labels' => ['approved', 'pending', 'rejected'],
                'values' => [
                    User::companies()->where('approval_status', 'approved')->count(),
                    User::companies()->where('approval_status', 'pending')->count(),
                    User::companies()->where('approval_status', 'rejected')->count(),
                ],
            ],
        ]);
    }

    /**
     * Recent activity built from existing timestamps (no separate activity log table).
     * Approval decisions are not listed because their time is not stored.
     */
    public function activities(): JsonResponse
    {
        $limit = 8;
        $items = collect();

        User::members()->latest()->limit($limit)->get()->each(fn ($u) => $items->push([
            'type' => 'member_registered',
            'title' => $u->fullName().' joined as a student',
            'subtitle' => $u->university ?: 'New member',
            'at' => $u->created_at,
            'page' => 'members',
            'ref' => $u->id,
        ]));

        User::companies()->latest()->limit($limit)->get()->each(fn ($u) => $items->push([
            'type' => 'company_registered',
            'title' => ($u->company_name ?: $u->name).' registered a company account',
            'subtitle' => ucfirst($u->approval_status).' · '.($u->company_industry ?: 'Company'),
            'at' => $u->created_at,
            'page' => 'companies',
            'ref' => $u->id,
        ]));

        Task::with('company:id,name,company_name')->where('status', '!=', 'draft')->latest()->limit($limit)->get()
            ->each(fn ($t) => $items->push([
                'type' => 'task_published',
                'title' => 'New task: '.$t->title,
                'subtitle' => ($t->company?->company_name ?: $t->company?->name).' · '.number_format((float) $t->budget, 2),
                'at' => $t->created_at,
                'page' => 'tasks',
            'ref' => $t->id,
            ]));

        Application::with(['student:id,first_name,last_name,name', 'task:id,title'])->latest()->limit($limit)->get()
            ->each(fn ($a) => $items->push([
                'type' => 'application_submitted',
                'title' => ($a->student?->fullName() ?? 'A student').' applied to a task',
                'subtitle' => $a->task?->title,
                'at' => $a->created_at,
                'page' => 'applications',
            'ref' => $a->id,
            ]));

        Payment::with('task:id,title')->whereNotNull('received_at')->latest('received_at')->limit($limit)->get()
            ->each(fn ($p) => $items->push([
                'type' => 'payment_received',
                'title' => 'Company payment received · '.number_format((float) $p->gross_amount, 2),
                'subtitle' => $p->task?->title,
                'at' => $p->received_at,
                'page' => 'payments',
            'ref' => $p->id,
            ]));

        Payment::with(['task:id,title', 'student:id,first_name,last_name,name'])->where('status', 'paid')->whereNotNull('paid_at')
            ->latest('paid_at')->limit($limit)->get()
            ->each(fn ($p) => $items->push([
                'type' => 'payout_completed',
                'title' => 'Student payout completed · '.number_format((float) $p->student_amount, 2),
                'subtitle' => ($p->student?->fullName() ?? '').' · '.$p->task?->title,
                'at' => $p->paid_at,
                'page' => 'payments',
            'ref' => $p->id,
            ]));

        $result = $items->filter(fn ($i) => $i['at'])
            ->sortByDesc(fn ($i) => $i['at']->getTimestamp())
            ->take(12)
            ->map(fn ($i) => array_merge($i, ['at' => $i['at']->toIso8601String()]))
            ->values();

        return $this->success($result);
    }

    /* ------------------------------------------------------------------ */

    private function money($value): string
    {
        return number_format((float) $value, 2, '.', '');
    }

    /** Percentage change between this month and last month (null when there is no baseline). */
    private function growth($query, string $column, Carbon $thisMonth, Carbon $lastMonth): array
    {
        $current = (clone $query)->where($column, '>=', $thisMonth)->count();
        $previous = (clone $query)->whereBetween($column, [$lastMonth, $thisMonth->copy()->subSecond()])->count();

        return ['current' => $current, 'previous' => $previous, 'percent' => $this->percent($current, $previous)];
    }

    private function sumGrowth($query, string $dateColumn, string $sumColumn, Carbon $thisMonth, Carbon $lastMonth): array
    {
        $current = (float) (clone $query)->where($dateColumn, '>=', $thisMonth)->sum($sumColumn);
        $previous = (float) (clone $query)->whereBetween($dateColumn, [$lastMonth, $thisMonth->copy()->subSecond()])->sum($sumColumn);

        return ['current' => $this->money($current), 'previous' => $this->money($previous), 'percent' => $this->percent($current, $previous)];
    }

    private function percent(float $current, float $previous): ?float
    {
        if ($previous == 0.0) {
            return null;
        }

        return round(($current - $previous) / $previous * 100, 1);
    }

    /** Counts per month for the last 6 months (oldest first). */
    private function monthlyCounts($query, string $column): array
    {
        $start = now()->startOfMonth()->subMonthsNoOverflow(5);
        $dates = (clone $query)->where($column, '>=', $start)->pluck($column);

        return $this->countInBuckets($this->monthBuckets($start, 6), $dates);
    }

    private function monthlySums($query, string $dateColumn, string $sumColumn): array
    {
        $start = now()->startOfMonth()->subMonthsNoOverflow(5);
        $rows = (clone $query)->where($dateColumn, '>=', $start)->get([$dateColumn, $sumColumn]);

        return $this->sumInBuckets($this->monthBuckets($start, 6), $rows, $dateColumn, $sumColumn);
    }

    private function monthBuckets(Carbon $start, int $count): array
    {
        $buckets = [];
        for ($i = 0; $i < $count; $i++) {
            $from = $start->copy()->addMonthsNoOverflow($i);
            $buckets[] = ['from' => $from, 'to' => $from->copy()->endOfMonth(), 'label' => $from->format('M Y')];
        }

        return $buckets;
    }

    /** Time buckets for the selected chart range. */
    private function buckets(string $range): array
    {
        $buckets = [];

        if ($range === '7d' || $range === '30d') {
            $days = $range === '7d' ? 7 : 30;
            $start = now()->startOfDay()->subDays($days - 1);
            for ($i = 0; $i < $days; $i++) {
                $from = $start->copy()->addDays($i);
                $buckets[] = ['from' => $from, 'to' => $from->copy()->endOfDay(), 'label' => $from->format('M j')];
            }
        } elseif ($range === '90d') {
            $start = now()->startOfDay()->subDays(90);
            for ($i = 0; $i < 13; $i++) {
                $from = $start->copy()->addDays($i * 7);
                $to = $i === 12 ? now()->endOfDay() : $from->copy()->addDays(6)->endOfDay();
                $buckets[] = ['from' => $from, 'to' => $to, 'label' => $from->format('M j')];
            }
        } else { // this year, month by month
            $start = now()->startOfYear();
            $buckets = $this->monthBuckets($start, now()->month);
            foreach ($buckets as &$b) {
                $b['label'] = $b['from']->format('M');
            }
        }

        return $buckets;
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
