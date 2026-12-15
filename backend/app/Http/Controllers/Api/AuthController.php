<?php

namespace App\Http\Controllers\Api;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use App\Models\Setting;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Authentication for every role with Laravel Sanctum API tokens.
 * The separate frontend stores the token and sends it as "Authorization: Bearer <token>".
 */
class AuthController extends ApiController
{
    private const TOKEN_NAME = 'taskbridge-frontend';

    public function register(Request $request): JsonResponse
    {
        $role = $request->input('role');

        $rules = [
            'role' => ['required', Rule::in([User::ROLE_MEMBER, User::ROLE_COMPANY])], // no public admin registration
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:30', 'regex:/^[0-9+\-\s()]{7,30}$/'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers()],
        ];

        if ($role === User::ROLE_MEMBER) {
            $rules += [
                'university' => ['nullable', 'string', 'max:255'],
                'major' => ['nullable', 'string', 'max:255'],
                'graduation_year' => ['nullable', 'integer', 'min:1980', 'max:'.(now()->year + 8)],
            ];
        }

        if ($role === User::ROLE_COMPANY) {
            $rules += [
                'company_name' => ['required', 'string', 'max:255'],
                'company_industry' => ['required', 'string', 'max:150'],
                'company_website' => ['nullable', 'url:http,https', 'max:255'],
                'company_description' => ['required', 'string', 'min:20', 'max:2000'],
                'company_logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
                'commission_acknowledged' => ['accepted'],
            ];
        }

        $data = $request->validate($rules, [
            'phone.regex' => 'Please enter a valid phone number.',
            'commission_acknowledged.accepted' => 'Please confirm that you have read the commission policy.',
        ]);

        $attributes = [
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'name' => trim($data['first_name'].' '.$data['last_name']),
            'email' => strtolower($data['email']),
            'phone' => $data['phone'],
            'password' => $data['password'], // hashed by the "hashed" cast on the model
            'role' => $role,
            'status' => User::STATUS_ACTIVE,
        ];

        if ($role === User::ROLE_MEMBER) {
            // Students do not need manual approval.
            $attributes += [
                'approval_status' => User::APPROVAL_APPROVED,
                'university' => $data['university'] ?? null,
                'major' => $data['major'] ?? null,
                'graduation_year' => $data['graduation_year'] ?? null,
            ];
        } else {
            // Companies wait for an administrator before they can publish tasks.
            $attributes += [
                'approval_status' => User::APPROVAL_PENDING,
                'company_name' => $data['company_name'],
                'company_industry' => $data['company_industry'],
                'company_website' => $data['company_website'] ?? null,
                'company_description' => $data['company_description'],
            ];

            if ($request->hasFile('company_logo')) {
                $attributes['company_logo'] = $request->file('company_logo')->store('company-logos', 'public');
            }
        }

        $user = User::create($attributes);

        // Sign the new user in right away so the frontend can show the account status page.
        $token = $user->createToken(self::TOKEN_NAME, ['*'], now()->addDay())->plainTextToken;

        $message = $user->isCompany()
            ? 'Company account created. It is now waiting for administrator approval.'
            : 'Welcome to TaskBridge! Your account is ready.';

        return $this->success([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $user->toSafeArray(),
        ], $message, 201);
    }

    /** Login page for students and companies. */
    public function login(Request $request): JsonResponse
    {
        return $this->attempt($request, admin: false);
    }

    /** Separate login page for administrators. */
    public function adminLogin(Request $request): JsonResponse
    {
        return $this->attempt($request, admin: true);
    }

    private function attempt(Request $request, bool $admin): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($credentials['email']))->first();

        // Same message for "no such email" and "wrong password" to avoid account discovery.
        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            return $this->error('These credentials do not match our records.', 422, [
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if ($admin && ! $user->isAdmin()) {
            return $this->error('This page is for administrators only. Please use the main login page.', 403);
        }
        if (! $admin && $user->isAdmin()) {
            return $this->error('Administrators sign in from the admin login page.', 403);
        }

        if (! $user->isActive()) {
            return $this->error('Your account has been suspended. Please contact TaskBridge support.', 403);
        }

        // "Remember me" keeps the token for 30 days, otherwise for 1 day.
        $expiresAt = $request->boolean('remember') ? now()->addDays(30) : now()->addDay();
        $token = $user->createToken(self::TOKEN_NAME, ['*'], $expiresAt)->plainTextToken;

        return $this->success([
            'token' => $token,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
            'user' => $user->toSafeArray(),
        ], 'Signed in successfully.');
    }

    public function logout(Request $request): JsonResponse
    {
        // Revoke only the token used for this request (this browser / device).
        $token = $request->user()?->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return $this->success(null, 'You have been signed out.');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $user->toSafeArray() + ['currency' => Setting::currency()];
        if ($user->isCompany()) {
            $data += [
                'company_industry' => $user->company_industry,
                'company_website' => $user->company_website,
            ];
        }
        if ($user->isMember()) {
            $data += [
                'university' => $user->university,
                'major' => $user->major,
                'graduation_year' => $user->graduation_year,
            ];
        }

        return $this->success($data);
    }
}
