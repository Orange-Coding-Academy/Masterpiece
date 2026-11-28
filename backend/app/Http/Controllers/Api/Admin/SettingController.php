<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\CommissionRule;
use App\Models\Setting;
use App\Services\CommissionCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class SettingController extends ApiController
{
    /* ---------------------------- Admin profile ---------------------------- */

    public function profile(Request $request): JsonResponse
    {
        return $this->success($this->profileData($request->user()));
    }

    /** Accepts multipart/form-data (POST + _method=PUT) so an avatar can be uploaded. */
    public function updateProfile(Request $request): JsonResponse
    {
        $admin = $request->user();

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($admin->id)],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\-\s()]{7,30}$/'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_avatar' => ['nullable', 'boolean'],
        ], ['phone.regex' => 'Please enter a valid phone number.']);

        $admin->first_name = $data['first_name'];
        $admin->last_name = $data['last_name'];
        $admin->name = trim($data['name'] ?? '') ?: trim($data['first_name'].' '.$data['last_name']);
        $admin->email = strtolower($data['email']);
        $admin->phone = $data['phone'] ?? null;

        if ($request->hasFile('avatar') || $request->boolean('remove_avatar')) {
            if ($admin->avatar && ! str_starts_with($admin->avatar, 'http')) {
                Storage::disk('public')->delete($admin->avatar);
            }
            $admin->avatar = $request->hasFile('avatar') ? $request->file('avatar')->store('avatars', 'public') : null;
        }

        $admin->save();

        return $this->success($this->profileData($admin), 'Profile updated successfully.');
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $request->validate([
            'current_password' => ['required', 'current_password:web'],
            'password' => ['required', 'confirmed', 'different:current_password', Password::min(8)->letters()->numbers()],
        ], [
            'current_password.current_password' => 'The current password is incorrect.',
            'password.different' => 'The new password must be different from the current password.',
        ]);

        $admin = $request->user();
        $admin->password = $request->input('password'); // hashed by the model cast
        $admin->save();

        // Keep the current token valid but sign out every other device.
        $current = $admin->currentAccessToken();
        $admin->tokens()
            ->when($current instanceof PersonalAccessToken, fn ($q) => $q->where('id', '!=', $current->id))
            ->delete();

        return $this->success(null, 'Password changed successfully.');
    }

    private function profileData($admin): array
    {
        return [
            'id' => $admin->id,
            'first_name' => $admin->first_name,
            'last_name' => $admin->last_name,
            'name' => $admin->name,
            'email' => $admin->email,
            'phone' => $admin->phone,
            'avatar_url' => $admin->avatarUrl(),
            'role' => $admin->role,
            'created_at' => $this->iso($admin->created_at),
        ];
    }

    /* -------------------------- Commission rules --------------------------- */

    public function commissions(CommissionCalculator $calculator): JsonResponse
    {
        return $this->success($this->commissionData($calculator));
    }

    /**
     * Saves the whole rule set at once. Existing payments keep the percentage and
     * amounts stored on them, so these changes only affect future payments.
     */
    public function updateCommissions(Request $request, CommissionCalculator $calculator): JsonResponse
    {
        $data = $request->validate([
            'rules' => ['required', 'array', 'min:1', 'max:10'],
            'rules.*.id' => ['nullable', 'integer', 'exists:commission_rules,id'],
            'rules.*.name' => ['required', 'string', 'max:255'],
            'rules.*.min_amount' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'rules.*.max_amount' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'rules.*.percentage' => ['required', 'numeric', 'min:0', 'max:100'],
            'rules.*.is_active' => ['required', 'boolean'],
        ], [], [
            'rules.*.name' => 'rule name',
            'rules.*.min_amount' => 'minimum amount',
            'rules.*.max_amount' => 'maximum amount',
            'rules.*.percentage' => 'percentage',
        ]);

        $this->assertValidRanges($data['rules'], $calculator);

        DB::transaction(function () use ($data) {
            $keepIds = [];
            foreach ($data['rules'] as $rule) {
                $attributes = [
                    'name' => trim($rule['name']),
                    'min_amount' => number_format((float) $rule['min_amount'], 2, '.', ''),
                    'max_amount' => isset($rule['max_amount']) && $rule['max_amount'] !== '' ? number_format((float) $rule['max_amount'], 2, '.', '') : null,
                    'percentage' => number_format((float) $rule['percentage'], 2, '.', ''),
                    'is_active' => (bool) $rule['is_active'],
                ];

                $model = ! empty($rule['id']) ? CommissionRule::find($rule['id']) : null;
                $model ? $model->update($attributes) : $model = CommissionRule::create($attributes);
                $keepIds[] = $model->id;
            }

            // Rules removed in the editor are deleted. Payments do not reference rule IDs,
            // so historical payments are not affected.
            CommissionRule::whereNotIn('id', $keepIds)->delete();
        });

        return $this->success($this->commissionData($calculator), 'Commission rules saved. They apply to future payments only.');
    }

    /**
     * Active rules must cover every amount from 0 upwards exactly once:
     * starts at 0.00, no gaps (next min = previous max + 0.01), no overlaps,
     * and only the last rule may have no maximum.
     */
    private function assertValidRanges(array $rules, CommissionCalculator $calc): void
    {
        $fail = fn (string $msg) => throw ValidationException::withMessages(['rules' => [$msg]]);

        foreach ($rules as $i => $rule) {
            $hasMax = isset($rule['max_amount']) && $rule['max_amount'] !== '' && $rule['max_amount'] !== null;
            if ($hasMax && $calc->toCents($rule['max_amount']) < $calc->toCents($rule['min_amount'])) {
                $fail('Rule "'.$rule['name'].'": the maximum amount must be greater than or equal to the minimum amount.');
            }
        }

        $active = collect($rules)->filter(fn ($r) => (bool) $r['is_active'])
            ->sortBy(fn ($r) => $calc->toCents($r['min_amount']))->values();

        if ($active->isEmpty()) {
            $fail('At least one commission rule must be active.');
        }

        if ($calc->toCents($active[0]['min_amount']) !== 0) {
            $fail('The first active rule must start at 0.00 so that every task amount is covered.');
        }

        foreach ($active as $i => $rule) {
            $hasMax = isset($rule['max_amount']) && $rule['max_amount'] !== '' && $rule['max_amount'] !== null;
            $isLast = $i === $active->count() - 1;

            if (! $hasMax && ! $isLast) {
                $fail('Only the highest active rule can have no maximum amount ("'.$rule['name'].'" overlaps the rules after it).');
            }
            if ($hasMax && $isLast) {
                $fail('The highest active rule must have no maximum amount, otherwise amounts above '.number_format((float) $rule['max_amount'], 2).' are not covered.');
            }
            if (! $isLast) {
                $next = $active[$i + 1];
                $expected = $calc->toCents($rule['max_amount']) + 1;
                $actual = $calc->toCents($next['min_amount']);
                if ($actual < $expected) {
                    $fail('Rules "'.$rule['name'].'" and "'.$next['name'].'" overlap.');
                }
                if ($actual > $expected) {
                    $fail('There is a gap between "'.$rule['name'].'" and "'.$next['name'].'". "'.$next['name'].'" should start at '.$calc->fromCents($expected).'.');
                }
            }
        }
    }

    private function commissionData(CommissionCalculator $calculator): array
    {
        $examples = [];
        foreach (['40.00', '50.00', '100.00'] as $amount) {
            try {
                $examples[] = $calculator->calculate($amount);
            } catch (\RuntimeException) {
            }
        }

        return [
            'currency' => Setting::currency(),
            'rules' => CommissionRule::orderBy('min_amount')->orderBy('id')->get()->map->toPublicArray()->values(),
            'examples' => $examples,
        ];
    }
}
