<?php

namespace Tests\Feature;

use App\Models\CommissionRule;
use App\Models\Payment;
use App\Models\Task;
use App\Models\User;
use App\Services\CommissionCalculator;
use App\Services\PayoutService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PaymentTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
        CommissionRule::create(['name' => 'Standard Micro Task Commission', 'min_amount' => 0, 'max_amount' => 49.99, 'percentage' => 15, 'is_active' => true]);
        CommissionRule::create(['name' => 'Standard Task Commission', 'min_amount' => 50, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]);
    }

    private function payment(string $status, float $budget = 100): Payment
    {
        $company = User::factory()->create(['role' => 'company']);
        $student = User::factory()->create(['role' => 'member']);
        $task = Task::create([
            'company_id' => $company->id, 'assigned_student_id' => $student->id, 'title' => 'Task', 'slug' => 'task-'.uniqid(),
            'description' => 'D', 'budget' => $budget, 'status' => 'awaiting_admin_approval',
        ]);
        $amounts = app(CommissionCalculator::class)->calculate($budget);

        return Payment::create([
            'task_id' => $task->id, 'company_id' => $company->id, 'student_id' => $student->id,
            'gross_amount' => $amounts['gross_amount'], 'commission_percentage' => $amounts['commission_percentage'],
            'commission_amount' => $amounts['commission_amount'], 'student_amount' => $amounts['student_amount'],
            'status' => $status, 'received_at' => $status === 'received' ? now() : null,
        ]);
    }

    public function test_commission_calculation_follows_the_rules(): void
    {
        $calc = app(CommissionCalculator::class);

        $this->assertSame(['15.00', '6.00', '34.00'], array_values(array_intersect_key($calc->calculate('40.00'), array_flip(['commission_percentage', 'commission_amount', 'student_amount']))));
        $this->assertSame('10.00', $calc->calculate('50.00')['commission_percentage']); // boundary: 50 uses 10%
        $this->assertSame('5.00', $calc->calculate('50.00')['commission_amount']);
        $this->assertSame('45.00', $calc->calculate('50.00')['student_amount']);
        $this->assertSame('10.00', $calc->calculate('100.00')['commission_amount']);
        $this->assertSame('90.00', $calc->calculate('100.00')['student_amount']);
        $this->assertSame('15.00', $calc->calculate('49.99')['commission_percentage']);
        $this->assertSame('7.50', $calc->calculate('49.99')['commission_amount']); // 7.4985 → 7.50
        $this->assertSame('42.49', $calc->calculate('49.99')['student_amount']);
    }

    public function test_unreceived_payment_cannot_be_paid_out(): void
    {
        $payment = $this->payment('pending');

        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$payment->id}/payout")->assertStatus(409);
        $this->assertSame('pending', $payment->fresh()->status);
        $this->assertNull($payment->fresh()->paid_at);
    }

    /** Stands in for the payment provider so the payout flow can be tested. */
    private function fakeProvider(): void
    {
        $this->app->instance(PayoutService::class, new class(app(\App\Services\StripeService::class), app(\App\Services\PortfolioService::class)) extends PayoutService
        {
            public function isAvailable(): bool
            {
                return true;
            }

            public function send(\App\Models\Payment $payment): array
            {
                return ['reference' => 'TEST-'.$payment->id];
            }
        });
    }

    public function test_payout_is_refused_until_the_payment_provider_is_connected(): void
    {
        $payment = $this->payment('received');

        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$payment->id}/payout")
            ->assertStatus(503)
            ->assertJsonPath('success', false);
        $this->assertSame('received', $payment->fresh()->status);
        $this->assertNull($payment->fresh()->paid_at);
    }

    public function test_payout_updates_the_payment_and_prevents_duplicates(): void
    {
        $this->fakeProvider();
        $payment = $this->payment('received');

        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$payment->id}/payout")
            ->assertOk()
            ->assertJsonPath('data.payout.reference', 'TEST-'.$payment->id)
            ->assertJsonPath('data.payment.status', 'paid');

        $fresh = $payment->fresh();
        $this->assertSame('paid', $fresh->status);
        $this->assertNotNull($fresh->paid_at);
        $this->assertSame('90.00', $fresh->student_amount); // stored amount used

        // The task is completed, the student is notified and the task is in the portfolio.
        $this->assertSame('completed', $fresh->task->status);
        $this->assertSame(1, $fresh->student->notifications()->where('data->kind', 'payout_sent')->count());
        $this->assertSame('Task', $fresh->student->portfolio->completed_projects[0]['title']);

        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$payment->id}/payout")->assertStatus(409);
    }

    public function test_payout_requires_the_assigned_student(): void
    {
        $this->fakeProvider();
        $payment = $this->payment('received');
        $payment->task->update(['assigned_student_id' => User::factory()->create(['role' => 'member'])->id]);

        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$payment->id}/payout")->assertStatus(409);
    }

    public function test_financial_summary_counts_only_commission_as_revenue(): void
    {
        $this->fakeProvider();
        $this->payment('received', 100);   // commission 10
        $paid = $this->payment('received', 40); // commission 6
        $this->actingAs($this->admin)->postJson("/api/admin/payments/{$paid->id}/payout")->assertOk();
        $this->payment('pending', 200);    // not received → not revenue
        $this->payment('failed', 300);     // failed → not revenue

        $this->actingAs($this->admin)->getJson('/api/admin/payments/summary')
            ->assertOk()
            ->assertJsonPath('data.cards.gross_received', '140.00')
            ->assertJsonPath('data.cards.commission_revenue', '16.00')
            ->assertJsonPath('data.cards.outstanding_payouts', '90.00')
            ->assertJsonPath('data.cards.payouts_completed', '34.00')
            ->assertJsonPath('data.cards.pending_company_payments', '200.00');
    }

    public function test_rule_changes_do_not_alter_historical_payments(): void
    {
        $payment = $this->payment('received', 40);

        $this->actingAs($this->admin)->putJson('/api/admin/settings/commissions', ['rules' => [
            ['name' => 'Flat', 'min_amount' => 0, 'max_amount' => null, 'percentage' => 20, 'is_active' => true],
        ]])->assertOk();

        $fresh = $payment->fresh();
        $this->assertSame('15.00', $fresh->commission_percentage);
        $this->assertSame('6.00', $fresh->commission_amount);

        // New calculations use the new rule.
        $this->assertSame('8.00', app(CommissionCalculator::class)->calculate('40.00')['commission_amount']);
    }

    public function test_invalid_or_overlapping_commission_rules_are_rejected(): void
    {
        $cases = [
            'overlap' => [['name' => 'A', 'min_amount' => 0, 'max_amount' => 60, 'percentage' => 15, 'is_active' => true], ['name' => 'B', 'min_amount' => 50, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]],
            'gap' => [['name' => 'A', 'min_amount' => 0, 'max_amount' => 40, 'percentage' => 15, 'is_active' => true], ['name' => 'B', 'min_amount' => 50, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]],
            'not from zero' => [['name' => 'A', 'min_amount' => 10, 'max_amount' => null, 'percentage' => 15, 'is_active' => true]],
            'top capped' => [['name' => 'A', 'min_amount' => 0, 'max_amount' => 100, 'percentage' => 15, 'is_active' => true]],
            'bad percentage' => [['name' => 'A', 'min_amount' => 0, 'max_amount' => null, 'percentage' => 120, 'is_active' => true]],
            'negative' => [['name' => 'A', 'min_amount' => -5, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]],
        ];

        foreach ($cases as $label => $rules) {
            $this->actingAs($this->admin)->putJson('/api/admin/settings/commissions', ['rules' => $rules])
                ->assertStatus(422, "Case [{$label}] should be rejected.");
        }

        $this->assertSame(2, CommissionRule::count()); // unchanged
    }

    public function test_company_registration_page_data_reflects_updated_rules(): void
    {
        $this->actingAs($this->admin)->putJson('/api/admin/settings/commissions', ['rules' => [
            ['name' => 'Small', 'min_amount' => 0, 'max_amount' => 99.99, 'percentage' => 12, 'is_active' => true],
            ['name' => 'Large', 'min_amount' => 100, 'max_amount' => null, 'percentage' => 8, 'is_active' => true],
        ]])->assertOk();

        $this->getJson('/api/commission-rules')->assertOk()
            ->assertJsonPath('data.rules.0.name', 'Small')
            ->assertJsonPath('data.rules.1.percentage', '8.00');
    }
}
