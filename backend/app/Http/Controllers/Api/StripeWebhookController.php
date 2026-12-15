<?php

namespace App\Http\Controllers\Api;

use App\Services\StripeService;
use App\Services\TaskPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * POST /api/stripe/webhook
 *
 * Stripe calls this address by itself when a payment finishes, even if the
 * company closes the browser before coming back to the website.
 * Set it up in the Stripe dashboard (or with the Stripe CLI while testing):
 *   stripe listen --forward-to http://127.0.0.1:8000/api/stripe/webhook
 * and put the signing secret in .env: STRIPE_WEBHOOK_SECRET=whsec_...
 */
class StripeWebhookController extends ApiController
{
    public function handle(Request $request, StripeService $stripe, TaskPaymentService $payments): JsonResponse
    {
        $payload = $request->getContent();

        if (! $stripe->isValidWebhook($payload, $request->header('Stripe-Signature'))) {
            return $this->error('Invalid Stripe signature.', 400);
        }

        $event = json_decode($payload, true);

        if (($event['type'] ?? '') === 'checkout.session.completed') {
            try {
                $payments->completeFromStripeSession($event['data']['object']);
            } catch (RuntimeException $e) {
                // Stripe only needs to know we received the event.
                return $this->success(null, $e->getMessage());
            }
        }

        return $this->success(null, 'Received.');
    }
}
