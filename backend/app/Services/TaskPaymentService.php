<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * What happens when Stripe confirms that a company paid for a task:
 *  - the task becomes "awaiting_admin_approval" (the money is with TaskBridge now)
 *  - a payment record is saved with the commission (status "received")
 *  - the company, the admins and the student get a notification
 *
 * The task becomes "completed" later, when the admin sends the money to the student (PayoutService).
 *
 * Used by the "confirm payment" endpoint and by the Stripe webhook,
 * so it is safe to call twice for the same payment.
 */
class TaskPaymentService
{
    public function __construct(private CommissionCalculator $commission)
    {
    }

    /**
     * @param  array  $session  The Checkout session returned by Stripe.
     */
    public function completeFromStripeSession(array $session): Payment
    {
        if (($session['payment_status'] ?? '') !== 'paid') {
            throw new RuntimeException('This payment is not finished yet.');
        }

        $taskId = (int) ($session['metadata']['task_id'] ?? 0);

        $payment = DB::transaction(function () use ($session, $taskId) {
            // Lock the task so two requests cannot complete it at the same time.
            $task = Task::lockForUpdate()->find($taskId);
            if (! $task) {
                throw new RuntimeException('The task for this payment was not found.');
            }

            // Already done (for example the webhook arrived first): return the saved payment.
            $existing = Payment::where('task_id', $task->id)->first();
            if ($existing && in_array($existing->status, [Payment::STATUS_RECEIVED, Payment::STATUS_PAID], true)) {
                return $existing;
            }

            if (! $task->assigned_student_id) {
                throw new RuntimeException('This task has no assigned student.');
            }

            // Commission is calculated now and saved, so later rule changes do not affect it.
            $amounts = $this->commission->calculate($task->budget);

            $payment = Payment::updateOrCreate(
                ['task_id' => $task->id],
                [
                    'company_id' => $task->company_id,
                    'student_id' => $task->assigned_student_id,
                    'gross_amount' => $amounts['gross_amount'],
                    'commission_percentage' => $amounts['commission_percentage'],
                    'commission_amount' => $amounts['commission_amount'],
                    'student_amount' => $amounts['student_amount'],
                    'stripe_payment_intent_id' => $session['payment_intent'] ?? null,
                    'stripe_checkout_session_id' => $session['id'] ?? null,
                    'status' => Payment::STATUS_RECEIVED,
                    'received_at' => now(),
                ]
            );

            $task->update(['status' => 'awaiting_admin_approval']);

            return $payment;
        });

        $this->notify($payment);

        return $payment;
    }

    private function notify(Payment $payment): void
    {
        // Only notify once (the first time the payment is saved).
        if (! $payment->wasRecentlyCreated && ! $payment->wasChanged('status')) {
            return;
        }

        $task = $payment->task;
        $amount = number_format((float) $payment->gross_amount, 2);

        $payment->company?->notify(new TaskBridgeNotification(
            'payment_completed',
            'Payment successful',
            "You paid {$amount} for \"{$task->title}\". TaskBridge will now pay the student.",
            '/company/payments'
        ));

        foreach (User::where('role', 'admin')->get() as $admin) {
            $admin->notify(new TaskBridgeNotification(
                'payment_received',
                'Company payment received',
                "{$payment->company?->company_name} paid {$amount} for \"{$task->title}\".",
                '/admin/payments?view='.$payment->id
            ));
        }

        $studentAmount = number_format((float) $payment->student_amount, 2);
        $payment->student?->notify(new TaskBridgeNotification(
            'task_approved',
            'Work approved and paid by the company',
            "The company approved your work on \"{$task->title}\" and paid. You will receive {$studentAmount} after the admin approves the payout.",
            '/member/profile#payments'
        ));
    }
}
