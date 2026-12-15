<?php

namespace App\Services;

use App\Exceptions\PayoutUnavailableException;
use App\Models\Payment;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * The admin sends the student's share of a task payment with Stripe Connect.
 *
 *  1. The company paid the full task amount to the admin's Stripe account.
 *  2. The admin clicks "Pay student".
 *  3. We send (amount - commission) to the student's Stripe account (a "transfer").
 *  4. The payment becomes "paid", the task becomes "completed",
 *     the student gets a notification and the AI adds the task to the student's portfolio.
 */
class PayoutService
{
    public function __construct(private StripeService $stripe, private PortfolioService $portfolios)
    {
    }

    public function isAvailable(): bool
    {
        return $this->stripe->isConfigured();
    }

    /**
     * @return array{reference: string}
     */
    public function send(Payment $payment): array
    {
        if (! $this->isAvailable()) {
            throw new PayoutUnavailableException('Payments are not set up yet. Add STRIPE_SECRET to the backend .env file.');
        }

        $student = $payment->student;

        if (! $student->stripe_account_id) {
            throw new RuntimeException('The student has not connected a Stripe payout account yet. They can do it from their profile page.');
        }
        if (! $this->stripe->isAccountReady($student->stripe_account_id)) {
            throw new RuntimeException('The student has not finished the Stripe payout setup yet.');
        }
        if (! $payment->stripe_payment_intent_id) {
            throw new RuntimeException('This payment was not made with Stripe, so it cannot be sent with Stripe.');
        }

        // The company payment, and how much of it arrived in the admin account.
        $charge = $this->stripe->getChargeOfPaymentIntent($payment->stripe_payment_intent_id);
        $balance = $charge['balance_transaction'];

        // The student's part of the money, in the currency of the admin account.
        // Example: company paid 100, commission 10% -> student gets 90 / 100 of the amount.
        $share = (float) $payment->student_amount / (float) $payment->gross_amount;
        $amount = (int) floor($balance['amount'] * $share);

        $transfer = $this->stripe->createTransfer($amount, $balance['currency'], $student->stripe_account_id, $charge['id'], [
            'task_id' => (string) $payment->task_id,
            'payment_id' => (string) $payment->id,
        ]);

        $payment->update([
            'stripe_charge_id' => $charge['id'],
            'stripe_transfer_id' => $transfer['id'],
        ]);

        return ['reference' => $transfer['id']];
    }

    /**
     * After the money is sent: complete the task, tell the student and update the portfolio.
     */
    public function afterPayout(Payment $payment): void
    {
        $task = $payment->task;
        $task->update(['status' => 'completed', 'completed_at' => now()]);

        $amount = number_format((float) $payment->student_amount, 2);
        $payment->student->notify(new TaskBridgeNotification(
            'payout_sent',
            'You got paid',
            "TaskBridge sent you {$amount} for \"{$task->title}\". The task is now completed and added to your portfolio.",
            '/member/profile#payments'
        ));

        // The AI adds the task to the portfolio. If the AI fails, the payout is still done.
        try {
            $this->portfolios->addCompletedTask($payment->student, $task);
        } catch (\Throwable $e) {
            Log::warning('Portfolio update failed: '.$e->getMessage());
        }
    }
}
