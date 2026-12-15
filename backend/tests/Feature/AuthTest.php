<?php

namespace Tests\Feature;

use App\Models\CommissionRule;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    /** Requests come from the separate frontend, which only sends JSON. */
    private function spa(): static
    {
        return $this->withHeader('Origin', 'http://localhost');
    }

    public function test_admin_can_log_in_and_is_sent_to_the_dashboard(): void
    {
        User::factory()->create(['email' => 'admin@test.com', 'role' => 'admin']);

        $this->spa()->postJson('/api/auth/admin/login', ['email' => 'admin@test.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', 'admin')
            ->assertJsonPath('data.token_type', 'Bearer')
            ->assertJsonMissingPath('data.user.password');

        $this->assertSame(1, User::first()->tokens()->count());
    }

    public function test_admin_and_user_login_pages_are_separate(): void
    {
        User::factory()->create(['email' => 'admin@test.com', 'role' => 'admin']);
        User::factory()->create(['email' => 'member@test.com', 'role' => 'member']);

        $this->spa()->postJson('/api/auth/login', ['email' => 'admin@test.com', 'password' => 'password'])->assertForbidden();
        $this->spa()->postJson('/api/auth/admin/login', ['email' => 'member@test.com', 'password' => 'password'])->assertForbidden();
        $this->spa()->postJson('/api/auth/login', ['email' => 'member@test.com', 'password' => 'password'])->assertOk();

        $this->assertSame(1, \Laravel\Sanctum\PersonalAccessToken::count());
    }

    public function test_invalid_credentials_return_a_validation_error(): void
    {
        User::factory()->create(['email' => 'admin@test.com', 'role' => 'admin']);

        $this->spa()->postJson('/api/auth/admin/login', ['email' => 'admin@test.com', 'password' => 'wrong-password'])
            ->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonStructure(['errors' => ['email']]);

        $this->assertSame(0, User::first()->tokens()->count());
    }

    public function test_token_gives_access_and_logout_revokes_it(): void
    {
        User::factory()->create(['email' => 'admin@test.com', 'role' => 'admin']);
        $token = $this->postJson('/api/auth/admin/login', ['email' => 'admin@test.com', 'password' => 'password'])->json('data.token');

        $this->withToken($token)->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.role', 'admin');
        $this->withToken($token)->getJson('/api/admin/overview')->assertOk();
        $this->withToken($token)->postJson('/api/auth/logout')->assertOk();

        $this->assertSame(0, User::first()->tokens()->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_cors_allows_the_separate_frontend(): void
    {
        $this->withHeaders(['Origin' => 'http://localhost:5500', 'Access-Control-Request-Method' => 'POST'])
            ->options('/api/auth/login')
            ->assertHeader('Access-Control-Allow-Origin');
    }

    public function test_suspended_user_cannot_log_in(): void
    {
        User::factory()->create(['email' => 's@test.com', 'status' => 'suspended']);

        $this->spa()->postJson('/api/auth/login', ['email' => 's@test.com', 'password' => 'password'])
            ->assertForbidden()
            ->assertJsonPath('success', false);

        $this->assertSame(0, User::first()->tokens()->count());
    }

    public function test_student_can_register_as_an_active_member(): void
    {
        $this->spa()->postJson('/api/auth/register', [
            'role' => 'member',
            'first_name' => 'Lina',
            'last_name' => 'Haddad',
            'email' => 'lina@example.com',
            'phone' => '+962 79 123 4567',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'university' => 'University of Jordan',
        ])->assertCreated()->assertJsonPath('data.user.account_state', 'member_active');

        $user = User::where('email', 'lina@example.com')->first();
        $this->assertSame('member', $user->role);
        $this->assertSame('active', $user->status);
        $this->assertSame('approved', $user->approval_status);
        $this->assertNotSame('Secret123', $user->password); // hashed
    }

    public function test_company_registration_is_pending_and_requires_commission_acknowledgement(): void
    {
        $payload = [
            'role' => 'company',
            'first_name' => 'Rami',
            'last_name' => 'Haddad',
            'email' => 'hello@acme.example',
            'phone' => '+962 6 555 1234',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'company_name' => 'Acme',
            'company_industry' => 'Software',
            'company_description' => 'We build software products for local businesses.',
        ];

        $this->spa()->postJson('/api/auth/register', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['commission_acknowledged']);

        $this->spa()->postJson('/api/auth/register', $payload + ['commission_acknowledged' => '1'])
            ->assertCreated()
            ->assertJsonPath('data.user.account_state', 'company_pending');

        $company = User::where('email', 'hello@acme.example')->first();
        $this->assertSame('company', $company->role);
        $this->assertSame('pending', $company->approval_status);
        $this->assertFalse($company->canPublishTasks());
    }

    public function test_public_admin_registration_is_not_possible(): void
    {
        $this->spa()->postJson('/api/auth/register', [
            'role' => 'admin', 'first_name' => 'X', 'last_name' => 'Y', 'email' => 'x@y.com',
            'phone' => '0790000000', 'password' => 'Secret123', 'password_confirmation' => 'Secret123',
        ])->assertStatus(422)->assertJsonValidationErrors(['role']);

        $this->assertDatabaseMissing('users', ['email' => 'x@y.com']);
    }

    public function test_duplicate_email_is_rejected(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->spa()->postJson('/api/auth/register', [
            'role' => 'member', 'first_name' => 'A', 'last_name' => 'B', 'email' => 'taken@example.com',
            'phone' => '0790000000', 'password' => 'Secret123', 'password_confirmation' => 'Secret123',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);
    }

    public function test_public_commission_rules_endpoint_returns_database_rules(): void
    {
        CommissionRule::create(['name' => 'Micro', 'min_amount' => 0, 'max_amount' => 49.99, 'percentage' => 15, 'is_active' => true]);
        CommissionRule::create(['name' => 'Standard', 'min_amount' => 50, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]);

        $this->getJson('/api/commission-rules')
            ->assertOk()
            ->assertJsonCount(2, 'data.rules')
            ->assertJsonPath('data.examples.0.gross_amount', '40.00')
            ->assertJsonPath('data.examples.0.commission_amount', '6.00')
            ->assertJsonPath('data.examples.0.student_amount', '34.00');
    }

    public function test_login_is_rate_limited(): void
    {
        User::factory()->create(['email' => 'admin@test.com', 'role' => 'admin']);

        for ($i = 0; $i < 5; $i++) {
            $this->spa()->postJson('/api/auth/login', ['email' => 'admin@test.com', 'password' => 'nope'])->assertStatus(422);
        }

        $this->spa()->postJson('/api/auth/login', ['email' => 'admin@test.com', 'password' => 'nope'])->assertStatus(429);
    }
}
