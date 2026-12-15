<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Payment;
use App\Services\PortfolioService;
use App\Services\StripeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\PersonalAccessToken;
use RuntimeException;

/**
 * The student's profile page.
 *
 *   GET  /api/member/profile                 my information + skills + payout account status
 *   PUT  /api/member/profile                 edit (form-data because of the photo)
 *   PUT  /api/member/profile/password        change the password
 *   GET  /api/member/payments                the money I received (and waiting)
 *   POST /api/member/payout/connect          open the Stripe page to add bank/card details
 *   GET  /api/member/payout/status           is my Stripe account ready?
 *   POST /api/member/payout/dashboard        open my Stripe dashboard
 */
class ProfileController extends ApiController
{
    public function show(Request $request, PortfolioService $portfolios): JsonResponse
    {
        return $this->success($this->profile($request->user(), $portfolios));
    }

    public function update(Request $request, PortfolioService $portfolios): JsonResponse
    {
        $student = $request->user();

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($student->id)],
            'phone' => ['required', 'string', 'max:30', 'regex:/^[0-9+\-\s()]{7,30}$/'],
            'university' => ['nullable', 'string', 'max:255'],
            'major' => ['nullable', 'string', 'max:255'],
            'graduation_year' => ['nullable', 'integer', 'min:1980', 'max:'.(now()->year + 8)],
            'bio' => ['nullable', 'string', 'max:2000'],
            'skills' => ['nullable', 'array', 'max:30'],
            'skills.*' => ['nullable', 'string', 'max:100'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_avatar' => ['nullable', 'boolean'],
        ], ['phone.regex' => 'Please enter a valid phone number.']);

        $student->first_name = $data['first_name'];
        $student->last_name = $data['last_name'];
        $student->name = trim($data['first_name'].' '.$data['last_name']);
        $student->email = strtolower($data['email']);
        $student->phone = $data['phone'];
        $student->university = $data['university'] ?? null;
        $student->major = $data['major'] ?? null;
        $student->graduation_year = $data['graduation_year'] ?? null;
        $student->bio = $data['bio'] ?? null;

        if ($request->boolean('remove_avatar') && $student->avatar) {
            Storage::disk('public')->delete($student->avatar);
            $student->avatar = null;
        }
        if ($request->hasFile('avatar')) {
            if ($student->avatar) {
                Storage::disk('public')->delete($student->avatar);
            }
            $student->avatar = $request->file('avatar')->store('avatars', 'public');
        }

        $student->save();

        // The skills are kept in the portfolio.
        if ($request->has('skills')) {
            $skills = array_values(array_unique(array_filter(array_map('trim', $data['skills'] ?? []))));
            $portfolios->forStudent($student)->update(['skills' => $skills]);
        }

        return $this->success($this->profile($student->fresh('portfolio'), $portfolios), 'Your profile was updated.');
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ]);

        $student = $request->user();
        if (! Hash::check($data['current_password'], $student->password)) {
            return $this->error('The current password is not correct.', 422, ['current_password' => ['The current password is not correct.']]);
        }

        $student->password = $data['password'];
        $student->save();

        // Sign out the other devices, keep this one.
        $current = $student->currentAccessToken();
        $student->tokens()->when($current instanceof PersonalAccessToken, fn ($q) => $q->where('id', '!=', $current->id))->delete();

        return $this->success(null, 'Your password was changed.');
    }

    public function payments(Request $request): JsonResponse
    {
        $student = $request->user();

        $payments = Payment::with('task.company')
            ->where('student_id', $student->id)
            ->whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])
            ->latest('received_at')
            ->paginate($this->perPage($request, 8));

        return $this->success($this->paginated($payments, fn (Payment $p) => [
            'id' => $p->id,
            'task_id' => $p->task_id,
            'task_title' => $p->task?->title,
            'company_name' => $p->task?->company?->company_name,
            'task_amount' => $p->gross_amount,
            'commission_amount' => $p->commission_amount,
            'commission_percentage' => $p->commission_percentage,
            'amount' => $p->student_amount,
            // received = the company paid, the admin has not sent it yet. paid = I got the money.
            'status' => $p->status,
            'status_label' => $p->status === Payment::STATUS_PAID ? 'Paid to you' : 'Waiting for admin approval',
            'received_at' => $this->iso($p->received_at),
            'paid_at' => $this->iso($p->paid_at),
        ], [
            'summary' => [
                'total_earned' => number_format((float) Payment::where('student_id', $student->id)->where('status', Payment::STATUS_PAID)->sum('student_amount'), 2, '.', ''),
                'waiting' => number_format((float) Payment::where('student_id', $student->id)->where('status', Payment::STATUS_RECEIVED)->sum('student_amount'), 2, '.', ''),
            ],
        ]));
    }

    /** Creates the Stripe account (first time) and returns the Stripe setup page. */
    public function connectPayout(Request $request, StripeService $stripe): JsonResponse
    {
        $student = $request->user();

        try {
            if (! $stripe->isConfigured()) {
                throw new RuntimeException('Payments are not set up yet. Ask the admin to add STRIPE_SECRET to the backend .env file.');
            }
            if (! $student->stripe_account_id) {
                $student->stripe_account_id = $stripe->createStudentAccount($student->email, $student->id);
                $student->save();
            }

            $back = rtrim(config('taskbridge.frontend_url'), '/').'/member/profile?payout=done';
            $again = rtrim(config('taskbridge.frontend_url'), '/').'/member/profile?payout=retry';
            $url = $stripe->createOnboardingLink($student->stripe_account_id, $back, $again);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 503);
        }

        return $this->success(['url' => $url]);
    }

    public function payoutStatus(Request $request, StripeService $stripe): JsonResponse
    {
        return $this->success($this->payoutInfo($request->user(), $stripe));
    }

    public function payoutDashboard(Request $request, StripeService $stripe): JsonResponse
    {
        $student = $request->user();
        if (! $student->stripe_account_id) {
            return $this->error('Connect your Stripe account first.', 409);
        }

        try {
            return $this->success(['url' => $stripe->createDashboardLink($student->stripe_account_id)]);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 503);
        }
    }

    private function payoutInfo($student, StripeService $stripe): array
    {
        $ready = false;
        if ($student->stripe_account_id && $stripe->isConfigured()) {
            try {
                $ready = $stripe->isAccountReady($student->stripe_account_id);
            } catch (RuntimeException) {
                $ready = false;
            }
        }

        return [
            'stripe_enabled' => $stripe->isConfigured(),
            'connected' => (bool) $student->stripe_account_id,
            'ready' => $ready,
        ];
    }

    private function profile($student, PortfolioService $portfolios): array
    {
        return [
            'first_name' => $student->first_name,
            'last_name' => $student->last_name,
            'full_name' => $student->fullName(),
            'email' => $student->email,
            'phone' => $student->phone,
            'university' => $student->university,
            'major' => $student->major,
            'graduation_year' => $student->graduation_year,
            'bio' => $student->bio,
            'avatar_url' => $student->avatarUrl(),
            'skills' => $portfolios->skillNames($student),
            'created_at' => $this->iso($student->created_at),
            'payout_connected' => (bool) $student->stripe_account_id,
        ];
    }
}
