<?php

namespace App\Services;

use App\Models\Payment;
use RuntimeException;

/**
 * Sends the student's share of a received payment.
 *
 * Phase 1 ships with the "demo" driver only: it does NOT move real money. It returns a
 * clearly labelled simulated reference so the full database workflow can be demonstrated.
 *
 * To integrate real payouts later (e.g. Stripe Connect):
 *  1. add a "stripe" branch that creates a Transfer to the student's connected account,
 *  2. mark the payment as paid only after Stripe confirms the transfer (webhook event),
 *  3. keep secret keys in .env (STRIPE_SECRET) — never in frontend code.
 */
class PayoutService
{
    /**
     * @return array{driver: string, demo: bool, reference: string, message: string}
     */
    public function send(Payment $payment): array
    {
        $driver = config('taskbridge.payout_driver', 'demo');

        if ($driver === 'demo') {
            return [
                'driver' => 'demo',
                'demo' => true,
                'reference' => 'DEMO-PAYOUT-'.$payment->id.'-'.now()->format('YmdHis'),
                'message' => 'Simulated payout recorded. No real money was transferred.',
            ];
        }

        throw new RuntimeException("Payout driver [{$driver}] is not configured.");
    }
}
