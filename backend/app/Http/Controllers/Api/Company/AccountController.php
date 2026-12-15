<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * The company's own account.
 *
 *   GET /api/company/account            company and representative details
 *   PUT /api/company/account            update details and logo (form-data because of the logo)
 *   PUT /api/company/account/password   change the password
 */
class AccountController extends ApiController
{
    public function show(Request $request): JsonResponse
    {
        return $this->success($this->account($request->user()));
    }

    public function update(Request $request): JsonResponse
    {
        $company = $request->user();

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($company->id)],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9\s\-()]{7,20}$/'],
            'company_name' => ['required', 'string', 'max:255'],
            'company_industry' => ['required', 'string', 'max:150'],
            'company_website' => ['nullable', 'url', 'max:255'],
            'company_description' => ['required', 'string', 'min:20', 'max:2000'],
            'logo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'remove_logo' => ['nullable', 'boolean'],
        ], [
            'phone.regex' => 'Please enter a valid phone number.',
            'logo.max' => 'The logo must be 2 MB or smaller.',
        ]);

        // Save a new logo (and delete the old one).
        if ($request->hasFile('logo')) {
            if ($company->company_logo) {
                Storage::disk('public')->delete($company->company_logo);
            }
            $company->company_logo = $request->file('logo')->store('company-logos', 'public');
        } elseif ($request->boolean('remove_logo') && $company->company_logo) {
            Storage::disk('public')->delete($company->company_logo);
            $company->company_logo = null;
        }

        $company->first_name = $data['first_name'];
        $company->last_name = $data['last_name'];
        $company->name = $data['first_name'].' '.$data['last_name'];
        $company->email = strtolower($data['email']);
        $company->phone = $data['phone'];
        $company->company_name = $data['company_name'];
        $company->company_industry = $data['company_industry'];
        $company->company_website = $data['company_website'] ?? null;
        $company->company_description = $data['company_description'];
        $company->save();

        return $this->success($this->account($company), 'Your account was updated.');
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $company = $request->user();

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', Password::min(8)->letters()->numbers(), 'different:current_password'],
        ], [
            'password.different' => 'The new password must be different from the current one.',
        ]);

        if (! Hash::check($data['current_password'], $company->password)) {
            return $this->error('Validation failed.', 422, [
                'current_password' => ['The current password is not correct.'],
            ]);
        }

        $company->password = $data['password'];
        $company->save();

        // Sign out the other devices, keep this one signed in.
        $currentToken = $company->currentAccessToken();
        if ($currentToken instanceof PersonalAccessToken) {
            $company->tokens()->where('id', '!=', $currentToken->id)->delete();
        }

        return $this->success(null, 'Your password was changed.');
    }

    private function account($company): array
    {
        return [
            'first_name' => $company->first_name,
            'last_name' => $company->last_name,
            'full_name' => $company->fullName(),
            'email' => $company->email,
            'phone' => $company->phone,
            'company_name' => $company->company_name,
            'company_industry' => $company->company_industry,
            'company_website' => $company->company_website,
            'company_description' => $company->company_description,
            'logo_url' => $company->logoUrl(),
            'approval_status' => $company->approval_status,
            'created_at' => $this->iso($company->created_at),
        ];
    }
}
