<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Payment;
use App\Models\Task;
use App\Services\StripeService;
use App\Services\TaskPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * The company's money: what it paid, what it still has to pay.
 *
 *   GET  /api/company/payments           list (filter by payment status, pages) + totals
 *   POST /api/company/payments/confirm   called after Stripe sends the company back
 *
 * Payment status of a task, as the company sees it:
 *   paid             -> the company approved the work and paid with Stripe
 *   awaiting_payment -> the student submitted the work; review it and pay
 *   in_progress      -> the student is still working (nothing to pay yet)
 */
class PaymentController extends ApiController
{
    private const STATUS_LABELS = [
        'paid' => 'Paid',
        'awaiting_payment' => 'Awaiting review & payment',
        'in_progress' => 'In progress',
    ];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(array_keys(self::STATUS_LABELS))],
        ]);

        $companyId = $request->user()->id;

        // Only tasks that have a student (open tasks have nothing to pay).
        $query = Task::where('company_id', $companyId)
            ->whereIn('status', ['in_progress', 'changes_requested', 'under_review', 'awaiting_admin_approval', 'completed'])
            ->with(['payment', 'assignedStudent']);

        $status = $request->query('status');
        if ($status === 'paid') {
            $query->whereIn('status', Task::PAID_BY_COMPANY);
        } elseif ($status === 'awaiting_payment') {
            $query->where('status', 'under_review');
        } elseif ($status === 'in_progress') {
            $query->whereIn('status', ['in_progress', 'changes_requested']);
        }

        if ($request->filled('search')) {
            $query->where('title', 'like', $this->like($request->query('search')));
        }

        $tasks = $query->orderByDesc('updated_at')->paginate($this->perPage($request));

        $totalPaid = Payment::where('company_id', $companyId)
            ->whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])
            ->sum('gross_amount');

        $awaiting = Task::where('company_id', $companyId)->where('status', 'under_review');
        $inProgress = Task::where('company_id', $companyId)->whereIn('status', ['in_progress', 'changes_requested']);

        return $this->success($this->paginated($tasks, fn (Task $task) => $this->row($task), [
            'summary' => [
                'total_paid' => number_format($totalPaid, 2, '.', ''),
                'paid_count' => Task::where('company_id', $companyId)->whereIn('status', Task::PAID_BY_COMPANY)->count(),
                'awaiting_amount' => number_format((clone $awaiting)->sum('budget'), 2, '.', ''),
                'awaiting_count' => (clone $awaiting)->count(),
                'in_progress_amount' => number_format((clone $inProgress)->sum('budget'), 2, '.', ''),
                'in_progress_count' => (clone $inProgress)->count(),
            ],
        ]));
    }

    /**
     * Stripe sends the company back to the website with ?session_id=cs_test_...
     * The website sends that id here, and we ask Stripe if it was really paid.
     */
    public function confirm(Request $request, StripeService $stripe, TaskPaymentService $payments): JsonResponse
    {
        $data = $request->validate([
            'session_id' => ['required', 'string', 'max:255'],
        ]);

        try {
            $session = $stripe->getCheckoutSession($data['session_id']);

            // Make sure this payment belongs to the signed-in company.
            if ((int) ($session['metadata']['company_id'] ?? 0) !== $request->user()->id) {
                return $this->error('This payment does not belong to your company.', 403);
            }

            $payment = $payments->completeFromStripeSession($session);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 409);
        }

        $task = $payment->task;

        return $this->success([
            'task_id' => $task->id,
            'task_title' => $task->title,
            'amount' => $payment->gross_amount,
            'paid_at' => $this->iso($payment->received_at),
        ], 'Payment successful. TaskBridge will now pay the student.');
    }

    private function row(Task $task): array
    {
        if (in_array($task->status, Task::PAID_BY_COMPANY, true)) {
            $paymentStatus = 'paid';
        } elseif ($task->status === 'under_review') {
            $paymentStatus = 'awaiting_payment';
        } else {
            $paymentStatus = 'in_progress';
        }

        return [
            'task_id' => $task->id,
            'task_title' => $task->title,
            'student_name' => $task->assignedStudent?->fullName(),
            'amount' => $task->payment?->gross_amount ?? $task->budget,
            'payment_status' => $paymentStatus,
            'payment_status_label' => self::STATUS_LABELS[$paymentStatus],
            'paid_at' => $this->iso($task->payment?->received_at),
            'updated_at' => $this->iso($task->updated_at),
        ];
    }
}
