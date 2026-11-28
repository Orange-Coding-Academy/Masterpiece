<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use App\Services\CommissionCalculator;
use App\Services\PayoutService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * Payments & payouts. One record per task:
 *   pending  → (company pays)          → received  (received_at, commission stored)
 *   received → (admin pays the student) → paid      (paid_at)
 * Platform revenue = commission_amount only, never the full task amount.
 */
class PaymentController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Payment::STATUSES)],
            'company_id' => ['nullable', 'integer'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'amount_min' => ['nullable', 'numeric', 'min:0'],
            'amount_max' => ['nullable', 'numeric', 'min:0'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'amount_high', 'amount_low'])],
        ]);

        $query = Payment::with([
            'task:id,title',
            'company:id,name,company_name',
            'student:id,first_name,last_name,name',
        ]);

        if ($search = $request->query('search')) {
            $like = $this->like($search);
            $query->where(function ($q) use ($like) {
                $q->whereHas('task', fn ($t) => $t->where('title', 'like', $like))
                    ->orWhereHas('student', fn ($s) => $s->where('name', 'like', $like)
                        ->orWhere('first_name', 'like', $like)->orWhere('last_name', 'like', $like));
            });
        }
        if ($companyId = $request->query('company_id')) {
            $query->where('company_id', $companyId);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }
        if ($request->filled('amount_min')) {
            $query->where('gross_amount', '>=', $request->query('amount_min'));
        }
        if ($request->filled('amount_max')) {
            $query->where('gross_amount', '<=', $request->query('amount_max'));
        }

        match ($request->query('sort', 'newest')) {
            'oldest' => $query->oldest()->orderBy('id'),
            'amount_high' => $query->orderByDesc('gross_amount'),
            'amount_low' => $query->orderBy('gross_amount'),
            default => $query->latest()->orderByDesc('id'),
        };

        $page = $query->paginate($this->perPage($request))->withQueryString();

        return $this->success($this->paginated($page, fn (Payment $p) => $this->row($p), [
            'filters' => [
                'statuses' => Payment::STATUSES,
                'companies' => User::companies()->whereHas('companyPayments')->orderBy('company_name')->get(['id', 'company_name', 'name'])
                    ->map(fn ($c) => ['id' => $c->id, 'name' => $c->company_name ?: $c->name]),
            ],
        ]));
    }

    public function summary(): JsonResponse
    {
        $received = [Payment::STATUS_RECEIVED, Payment::STATUS_PAID];
        $money = fn ($v) => number_format((float) $v, 2, '.', '');

        $cards = [
            'gross_received' => $money(Payment::whereIn('status', $received)->sum('gross_amount')),
            'commission_revenue' => $money(Payment::whereIn('status', $received)->sum('commission_amount')),
            'outstanding_payouts' => $money(Payment::where('status', 'received')->sum('student_amount')),
            'outstanding_payouts_count' => Payment::where('status', 'received')->count(),
            'payouts_completed' => $money(Payment::where('status', 'paid')->sum('student_amount')),
            'payouts_completed_count' => Payment::where('status', 'paid')->count(),
            'pending_company_payments' => $money(Payment::where('status', 'pending')->sum('gross_amount')),
            'pending_company_payments_count' => Payment::where('status', 'pending')->count(),
            'failed_count' => Payment::where('status', 'failed')->count(),
        ];

        // Last 6 months, month by month.
        $start = now()->startOfMonth()->subMonthsNoOverflow(5);
        $months = [];
        for ($i = 0; $i < 6; $i++) {
            $months[] = $start->copy()->addMonthsNoOverflow($i);
        }
        $index = fn ($date) => $date ? array_search($date->format('Y-m'), array_map(fn ($m) => $m->format('Y-m'), $months), true) : false;

        $gross = $commission = $payouts = array_fill(0, 6, 0);
        foreach (Payment::whereIn('status', $received)->where('received_at', '>=', $start)->get(['gross_amount', 'commission_amount', 'received_at']) as $p) {
            if (($i = $index($p->received_at)) !== false) {
                $gross[$i] += (int) round($p->gross_amount * 100);
                $commission[$i] += (int) round($p->commission_amount * 100);
            }
        }
        foreach (Payment::where('status', 'paid')->where('paid_at', '>=', $start)->get(['student_amount', 'paid_at']) as $p) {
            if (($i = $index($p->paid_at)) !== false) {
                $payouts[$i] += (int) round($p->student_amount * 100);
            }
        }
        $toMoney = fn (array $cents) => array_map(fn ($c) => round($c / 100, 2), $cents);

        $byCompany = Payment::whereIn('status', $received)
            ->selectRaw('company_id, SUM(gross_amount) as gross, SUM(commission_amount) as commission')
            ->groupBy('company_id')->orderByDesc('gross')->limit(6)->with('company:id,name,company_name')->get();

        return $this->success([
            'currency' => Setting::currency(),
            'cards' => $cards,
            'charts' => [
                'labels' => array_map(fn ($m) => $m->format('M Y'), $months),
                'gross' => $toMoney($gross),
                'commission' => $toMoney($commission),
                'payouts' => $toMoney($payouts),
                'payout_status' => [
                    'labels' => ['Awaiting payout', 'Paid to students'],
                    'values' => [(float) $cards['outstanding_payouts'], (float) $cards['payouts_completed']],
                    'counts' => [$cards['outstanding_payouts_count'], $cards['payouts_completed_count']],
                ],
                'by_company' => [
                    'labels' => $byCompany->map(fn ($r) => $r->company ? ($r->company->company_name ?: $r->company->name) : 'Unknown')->values(),
                    'gross' => $byCompany->map(fn ($r) => round((float) $r->gross, 2))->values(),
                    'commission' => $byCompany->map(fn ($r) => round((float) $r->commission, 2))->values(),
                ],
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $payment = Payment::with(['task.category', 'company', 'student'])->findOrFail($id);

        // The percentage stored on the payment is what was applied. We only show a rule
        // name when a current rule still has the same percentage for this amount.
        $currentRule = null;
        try {
            $rule = app(CommissionCalculator::class)->ruleFor($payment->gross_amount);
            if ((string) $rule->percentage === (string) $payment->commission_percentage) {
                $currentRule = $rule->name;
            }
        } catch (RuntimeException) {
        }

        return $this->success(array_merge($this->row($payment), [
            'applied_rule_name' => $currentRule,
            'stripe_payment_intent_id' => $payment->stripe_payment_intent_id,
            'updated_at' => $this->iso($payment->updated_at),
            'task' => $payment->task ? [
                'id' => $payment->task->id,
                'title' => $payment->task->title,
                'status' => $payment->task->status,
                'category' => $payment->task->category?->name,
                'budget' => $payment->task->budget,
            ] : null,
            'company' => $payment->company ? [
                'id' => $payment->company->id,
                'name' => $payment->company->company_name ?: $payment->company->name,
                'email' => $payment->company->email,
                'industry' => $payment->company->company_industry,
            ] : null,
            'student' => $payment->student ? [
                'id' => $payment->student->id,
                'name' => $payment->student->fullName(),
                'email' => $payment->student->email,
                'university' => $payment->student->university,
            ] : null,
        ]));
    }

    /**
     * DEMO ONLY — simulates the company paying for a completed task.
     * In production this step is triggered by a verified payment-provider event
     * (e.g. a Stripe "payment_intent.succeeded" webhook), not by the admin.
     * The commission is calculated and stored here, so later rule changes never
     * alter this payment.
     */
    public function confirmReceived(int $id, CommissionCalculator $calculator): JsonResponse
    {
        try {
            $payment = DB::transaction(function () use ($id, $calculator) {
                $payment = Payment::with('task')->lockForUpdate()->findOrFail($id);

                if ($payment->status !== Payment::STATUS_PENDING) {
                    throw new RuntimeException('Only pending payments can be marked as received.');
                }
                if (! $payment->task || $payment->task->status !== 'completed') {
                    throw new RuntimeException('The company can only pay for a task whose work has been accepted (completed).');
                }

                $amounts = $calculator->calculate($payment->task->budget);

                $payment->update([
                    'gross_amount' => $amounts['gross_amount'],
                    'commission_percentage' => $amounts['commission_percentage'],
                    'commission_amount' => $amounts['commission_amount'],
                    'student_amount' => $amounts['student_amount'],
                    'status' => Payment::STATUS_RECEIVED,
                    'received_at' => now(),
                ]);

                return $payment;
            });
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 409);
        }

        return $this->success([
            'payment' => $this->row($payment->fresh(['task', 'company', 'student'])),
            'demo' => true,
        ], 'Demo: company payment marked as received. No real money was charged.');
    }

    /**
     * Pays the student's share of a received payment (demo payout in Phase 1).
     * Row locking inside a transaction guarantees a payment can never be paid twice,
     * even if the button is clicked twice or two admins act at the same time.
     */
    public function payout(Request $request, int $id, PayoutService $payouts): JsonResponse
    {
        try {
            [$payment, $result] = DB::transaction(function () use ($id, $payouts) {
                $payment = Payment::with(['task', 'student'])->lockForUpdate()->findOrFail($id);

                if ($payment->status === Payment::STATUS_PAID) {
                    throw new RuntimeException('This student has already been paid for this task.');
                }
                if ($payment->status !== Payment::STATUS_RECEIVED) {
                    throw new RuntimeException('The company payment has not been received yet, so the student cannot be paid.');
                }
                if (! $payment->task || $payment->task->assigned_student_id !== $payment->student_id) {
                    throw new RuntimeException('The payment student does not match the student assigned to this task.');
                }
                if (! $payment->student || ! $payment->student->isMember()) {
                    throw new RuntimeException('The payee is not a valid student account.');
                }

                // Uses the amounts stored when the company payment was received.
                $result = $payouts->send($payment);

                $payment->update([
                    'status' => Payment::STATUS_PAID,
                    'paid_at' => now(),
                ]);

                return [$payment, $result];
            });
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 409);
        }

        return $this->success([
            'payment' => $this->row($payment->fresh(['task', 'company', 'student'])),
            'payout' => $result,
        ], $result['demo'] ? 'Demo payout completed: '.$result['message'] : 'Payout completed.');
    }

    private function row(Payment $p): array
    {
        return [
            'id' => $p->id,
            'task_id' => $p->task_id,
            'task_title' => $p->task?->title,
            'company_name' => $p->company ? ($p->company->company_name ?: $p->company->name) : null,
            'student_name' => $p->student?->fullName(),
            'gross_amount' => $p->gross_amount,
            'commission_percentage' => $p->commission_percentage,
            'commission_amount' => $p->commission_amount,
            'student_amount' => $p->student_amount,
            'status' => $p->status,
            'received_at' => $this->iso($p->received_at),
            'paid_at' => $this->iso($p->paid_at),
            'created_at' => $this->iso($p->created_at),
            'can_payout' => $p->status === Payment::STATUS_RECEIVED,
            'can_confirm' => $p->status === Payment::STATUS_PENDING,
        ];
    }
}
