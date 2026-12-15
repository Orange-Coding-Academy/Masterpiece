<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\Task;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Talks to the Stripe API (https://api.stripe.com) with Laravel's HTTP client.
 *
 * Who has which Stripe account:
 *  - The admin: the platform account (the STRIPE_SECRET key). Company payments arrive here.
 *  - A company: pays with its card on the Stripe Checkout page (nothing is saved on our side).
 *  - A student: a "connected account" (Stripe Connect, Accounts v2, "recipient" with the
 *    Express dashboard). The student fills in the
 *    bank / card details on Stripe's own page, so we never see or save them.
 *
 * Money flow:
 *  1. The company clicks "Approve & pay" -> createCheckout() returns a Stripe page URL.
 *  2. The company pays. The money goes to the platform (admin) account.
 *  3. Stripe sends the company back with ?session_id=... and we check it with getCheckoutSession().
 *  4. The admin clicks "Pay student" -> createTransfer() sends the student's share
 *     (the amount minus the commission) to the student's connected account.
 *
 * Setup: put your test secret key in .env:  STRIPE_SECRET=sk_test_...
 */
class StripeService
{
    private const API_URL = 'https://api.stripe.com/v1';

    /** Student accounts use the new Stripe Accounts API (v2). It talks JSON and needs a version header. */
    private const API_V2_URL = 'https://api.stripe.com/v2';

    private const API_V2_VERSION = '2026-11-18.endive';

    /** Currencies that Stripe counts in thousandths (1 JOD = 1000). */
    private const THREE_DECIMAL_CURRENCIES = ['bhd', 'jod', 'kwd', 'omr', 'tnd'];

    /** Currencies without decimals (500 JPY = 500). */
    private const ZERO_DECIMAL_CURRENCIES = ['bif', 'clp', 'djf', 'gnf', 'jpy', 'kmf', 'krw', 'mga', 'pyg', 'rwf', 'ugx', 'vnd', 'vuv', 'xaf', 'xof', 'xpf'];

    public function isConfigured(): bool
    {
        return ! empty(config('services.stripe.secret'));
    }

    public function currency(): string
    {
        $currency = config('services.stripe.currency') ?: Setting::currency();

        return strtolower($currency);
    }

    /** Converts 12.50 to the smallest unit Stripe expects (1250 USD cents, 12500 JOD fils...). */
    public function toStripeAmount(float $amount, string $currency): int
    {
        if (in_array($currency, self::THREE_DECIMAL_CURRENCIES, true)) {
            // Stripe asks that the last digit is 0 for these currencies.
            return (int) (round($amount * 100) * 10);
        }
        if (in_array($currency, self::ZERO_DECIMAL_CURRENCIES, true)) {
            return (int) round($amount);
        }

        return (int) round($amount * 100);
    }

    /**
     * Creates a Stripe Checkout page for paying a task.
     *
     * @return array{id: string, url: string}
     */
    public function createCheckout(Task $task, string $successUrl, string $cancelUrl): array
    {
        $this->checkConfigured();

        $currency = $this->currency();

        $response = Http::asForm()
            ->withToken(config('services.stripe.secret'))
            ->post(self::API_URL.'/checkout/sessions', [
                'mode' => 'payment',
                'success_url' => $successUrl,
                'cancel_url' => $cancelUrl,
                'client_reference_id' => (string) $task->id,
                'customer_email' => $task->company?->email,
                'line_items' => [[
                    'quantity' => 1,
                    'price_data' => [
                        'currency' => $currency,
                        'unit_amount' => $this->toStripeAmount((float) $task->budget, $currency),
                        'product_data' => [
                            'name' => 'Task: '.$task->title,
                            'description' => 'Payment for completed work on TaskBridge',
                        ],
                    ],
                ]],
                // We read these back after the payment to know which task was paid.
                'metadata' => [
                    'task_id' => (string) $task->id,
                    'company_id' => (string) $task->company_id,
                ],
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Stripe could not start the payment: '.($response->json('error.message') ?? 'unknown error'));
        }

        return [
            'id' => $response->json('id'),
            'url' => $response->json('url'),
        ];
    }

    /** Reads a Checkout session from Stripe (to check that it was paid). */
    public function getCheckoutSession(string $sessionId): array
    {
        $this->checkConfigured();

        $response = Http::withToken(config('services.stripe.secret'))
            ->get(self::API_URL.'/checkout/sessions/'.urlencode($sessionId));

        if ($response->failed()) {
            throw new RuntimeException('This Stripe payment could not be found.');
        }

        return $response->json();
    }

    /**
     * Checks that a webhook really comes from Stripe.
     * Stripe signs the request body with STRIPE_WEBHOOK_SECRET and sends the
     * signature in the "Stripe-Signature" header: t=timestamp,v1=signature
     */
    public function isValidWebhook(string $payload, ?string $signatureHeader): bool
    {
        $secret = config('services.stripe.webhook_secret');
        if (empty($secret) || empty($signatureHeader)) {
            return false;
        }

        $timestamp = null;
        $signatures = [];
        foreach (explode(',', $signatureHeader) as $part) {
            [$key, $value] = array_pad(explode('=', trim($part), 2), 2, null);
            if ($key === 't') {
                $timestamp = $value;
            }
            if ($key === 'v1') {
                $signatures[] = $value;
            }
        }

        // Ignore old requests (more than 5 minutes) so they cannot be replayed.
        if (! $timestamp || abs(time() - (int) $timestamp) > 300) {
            return false;
        }

        $expected = hash_hmac('sha256', $timestamp.'.'.$payload, $secret);
        foreach ($signatures as $signature) {
            if (hash_equals($expected, (string) $signature)) {
                return true;
            }
        }

        return false;
    }

    // ---------------------------------------------------------------
    // Stripe Connect: student accounts and transfers
    // ---------------------------------------------------------------

    /** The country of the admin's Stripe account. Student accounts are made in the same country. */
    public function platformCountry(): string
    {
        $this->checkConfigured();

        if (config('services.stripe.connect_country')) {
            return config('services.stripe.connect_country');
        }

        $response = $this->get('/account');

        return $response['country'] ?? 'US';
    }

    /**
     * Creates a Stripe account for a student and returns its id (acct_...).
     * "recipient" = an account that can receive transfers from the platform.
     * The platform (admin) pays the Stripe fees and is responsible for losses,
     * like a marketplace that pays its sellers.
     */
    public function createStudentAccount(string $email, int $userId): string
    {
        $response = $this->postV2('/core/accounts', [
            'contact_email' => $email,
            'display_name' => $email,
            'identity' => [
                'country' => strtolower($this->platformCountry()),
                'entity_type' => 'individual',
            ],
            'dashboard' => 'express',
            'defaults' => [
                'responsibilities' => [
                    'fees_collector' => 'application',
                    'losses_collector' => 'application',
                ],
            ],
            'configuration' => [
                'recipient' => [
                    'capabilities' => [
                        'stripe_balance' => [
                            'stripe_transfers' => ['requested' => true],
                        ],
                    ],
                ],
            ],
            'metadata' => ['user_id' => (string) $userId],
        ]);

        if ($response->failed()) {
            throw new RuntimeException('Stripe could not create the payout account: '.$this->errorOf($response));
        }

        return $response->json('id');
    }

    /** A Stripe page where the student adds the bank or card details. Returns the page URL. */
    public function createOnboardingLink(string $accountId, string $returnUrl, string $refreshUrl): string
    {
        // 1) The classic account link. In test mode it accepts http://localhost addresses.
        $response = Http::asForm()
            ->withToken(config('services.stripe.secret'))
            ->post(self::API_URL.'/account_links', [
                'account' => $accountId,
                'type' => 'account_onboarding',
                'return_url' => $returnUrl,
                'refresh_url' => $refreshUrl,
            ]);

        if ($response->successful() && $response->json('url')) {
            return $response->json('url');
        }

        // 2) The v2 account link. It only accepts https addresses.
        $response = $this->postV2('/core/account_links', [
            'account' => $accountId,
            'use_case' => [
                'type' => 'account_onboarding',
                'account_onboarding' => [
                    'return_url' => $this->https($returnUrl),
                    'refresh_url' => $this->https($refreshUrl),
                ],
            ],
        ]);

        if ($response->failed()) {
            throw new RuntimeException('Stripe could not open the payout setup page: '.$this->errorOf($response));
        }

        return $response->json('url');
    }

    /** Is the student's account ready to receive money? */
    public function isAccountReady(string $accountId): bool
    {
        $this->checkConfigured();

        $response = Http::withToken(config('services.stripe.secret'))
            ->withHeaders(['Stripe-Version' => self::API_V2_VERSION])
            ->get(self::API_V2_URL.'/core/accounts/'.urlencode($accountId).'?include=configuration.recipient');

        if ($response->successful()) {
            return $response->json('configuration.recipient.capabilities.stripe_balance.stripe_transfers.status') === 'active';
        }

        // An older account made with the v1 API.
        $account = $this->get('/accounts/'.urlencode($accountId));

        return ($account['details_submitted'] ?? false)
            && (($account['capabilities']['transfers'] ?? '') === 'active');
    }

    /** A link to the student's own Stripe dashboard (to see the money received). */
    public function createDashboardLink(string $accountId): string
    {
        $response = Http::asForm()
            ->withToken(config('services.stripe.secret'))
            ->post(self::API_URL.'/accounts/'.urlencode($accountId).'/login_links');

        if ($response->failed()) {
            throw new RuntimeException('Stripe could not open your dashboard: '.($response->json('error.message') ?? 'unknown error'));
        }

        return $response->json('url');
    }

    /**
     * The charge of a company payment, with its "balance transaction".
     * The balance transaction tells how much arrived in the admin account and in which currency.
     */
    public function getChargeOfPaymentIntent(string $paymentIntentId): array
    {
        $intent = $this->get('/payment_intents/'.urlencode($paymentIntentId));
        $chargeId = $intent['latest_charge'] ?? null;

        if (! $chargeId) {
            throw new RuntimeException('Stripe did not find the company payment for this task.');
        }

        return $this->get('/charges/'.urlencode($chargeId), ['expand' => ['balance_transaction']]);
    }

    /**
     * Sends money from the admin account to a student account.
     * "source_transaction" links the transfer to the company payment, so it works
     * even when that money is not available in the admin balance yet.
     */
    public function createTransfer(int $amount, string $currency, string $accountId, string $chargeId, array $metadata): array
    {
        $response = Http::asForm()
            ->withToken(config('services.stripe.secret'))
            ->post(self::API_URL.'/transfers', [
                'amount' => $amount,
                'currency' => $currency,
                'destination' => $accountId,
                'source_transaction' => $chargeId,
                'metadata' => $metadata,
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Stripe could not send the money: '.($response->json('error.message') ?? 'unknown error'));
        }

        return $response->json();
    }

    /** A GET request to Stripe. */
    private function get(string $path, array $query = []): array
    {
        $this->checkConfigured();

        $response = Http::withToken(config('services.stripe.secret'))->get(self::API_URL.$path, $query);

        if ($response->failed()) {
            throw new RuntimeException('Stripe error: '.($response->json('error.message') ?? 'unknown error'));
        }

        return $response->json();
    }

    /** A POST request to the Stripe v2 API (JSON body). */
    private function postV2(string $path, array $body)
    {
        $this->checkConfigured();

        return Http::withToken(config('services.stripe.secret'))
            ->withHeaders(['Stripe-Version' => self::API_V2_VERSION])
            ->asJson()
            ->post(self::API_V2_URL.$path, $body);
    }

    /** The error message Stripe sent (v1 and v2 use the same "error.message"). */
    private function errorOf($response): string
    {
        return $response->json('error.message') ?? ('HTTP '.$response->status());
    }

    /** Stripe v2 links only accept https addresses. */
    private function https(string $url): string
    {
        return preg_replace('#^http://#', 'https://', $url);
    }

    private function checkConfigured(): void
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Payments are not set up yet. Add STRIPE_SECRET to the backend .env file.');
        }
    }
}
