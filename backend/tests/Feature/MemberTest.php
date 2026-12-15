<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Category;
use App\Models\CommissionRule;
use App\Models\Payment;
use App\Models\Portfolio;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** The student (member) pages, the public tasks page and the Stripe payout. */
class MemberTest extends TestCase
{
    use RefreshDatabase;

    private User $student;
    private User $company;
    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->student = User::factory()->create(['role' => 'member', 'first_name' => 'Sara', 'last_name' => 'Ali', 'major' => 'Computer Science']);
        $this->company = User::factory()->create(['role' => 'company', 'approval_status' => 'approved', 'company_name' => 'Acme']);
        $this->category = Category::create(['name' => 'Web', 'slug' => 'web', 'is_active' => true]);
        CommissionRule::create(['name' => 'All', 'min_amount' => 0, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]);
        Portfolio::create(['student_id' => $this->student->id, 'skills' => ['Laravel', 'PHP'], 'completed_projects' => []]);
    }

    private function task(array $attributes = []): Task
    {
        return Task::create(array_merge([
            'company_id' => $this->company->id, 'category_id' => $this->category->id, 'title' => 'Build an API',
            'slug' => 'api-'.uniqid(), 'description' => 'A Laravel API for bookings', 'requirements' => 'REST endpoints',
            'expected_deliverables' => 'Code', 'budget' => 100, 'deadline' => now()->addDays(5)->toDateString(),
            'required_skills' => ['Laravel'], 'status' => 'open',
        ], $attributes));
    }

    private function application(): array
    {
        return [
            'cover_letter' => 'I have built three Laravel APIs during my studies and internship.',
            'proposed_solution' => 'I will design the routes first, then the models, then write tests for each endpoint.',
            'extra_links' => ['https://github.com/sara/api', ''],
        ];
    }

    public function test_public_tasks_page_shows_open_tasks_with_filters(): void
    {
        $this->task(['title' => 'Laravel task']);
        $this->task(['title' => 'Figma task', 'required_skills' => ['Figma']]);
        $this->task(['title' => 'Closed task', 'status' => 'in_progress']);

        $this->getJson('/api/tasks')->assertOk()->assertJsonPath('data.meta.total', 2);
        $this->getJson('/api/tasks?skill=figma')->assertOk()->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.title', 'Figma task');
        $this->getJson('/api/tasks?category_id='.$this->category->id.'&sort=oldest')->assertOk()
            ->assertJsonPath('data.items.0.title', 'Laravel task');
    }

    public function test_tasks_with_a_passed_deadline_are_hidden_and_closed(): void
    {
        $old = $this->task(['title' => 'Old task', 'deadline' => now()->subDay()->toDateString()]);
        $today = $this->task(['title' => 'Ends today', 'deadline' => now()->toDateString()]);

        $titles = collect($this->getJson('/api/tasks')->assertOk()->json('data.items'))->pluck('title');
        $this->assertNotContains('Old task', $titles);
        $this->assertContains('Ends today', $titles);

        $this->getJson('/api/tasks/'.$old->slug)->assertNotFound();
        $this->getJson('/api/tasks/'.$today->slug)->assertOk();

        Sanctum::actingAs($this->student);
        $this->postJson('/api/member/applications', ['task_id' => $old->id] + $this->application())->assertStatus(409);
    }

    public function test_applying_needs_login_and_notifies_the_company(): void
    {
        $task = $this->task();
        $this->postJson('/api/member/applications', array_merge($this->application(), ['task_id' => $task->id]))->assertUnauthorized();

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/apply/'.$task->id)->assertOk()
            ->assertJsonPath('data.student.name', 'Sara Ali')
            ->assertJsonPath('data.portfolio.skills.0', 'Laravel')
            ->assertJsonPath('data.already_applied', false);

        $this->postJson('/api/member/applications', array_merge($this->application(), ['task_id' => $task->id]))
            ->assertCreated()->assertJsonPath('data.extra_links', ['https://github.com/sara/api']);
        $this->assertSame(1, $this->company->notifications()->count());

        // Not twice.
        $this->postJson('/api/member/applications', array_merge($this->application(), ['task_id' => $task->id]))->assertStatus(409);
    }

    public function test_student_edits_and_deletes_a_pending_application_only(): void
    {
        $task = $this->task();
        $application = Application::create(['task_id' => $task->id, 'student_id' => $this->student->id, 'cover_letter' => 'Hi', 'proposed_solution' => 'X', 'status' => 'pending']);
        Sanctum::actingAs($this->student);

        $this->putJson('/api/member/applications/'.$application->id, $this->application())->assertOk();
        $this->assertSame('application_updated', $this->company->notifications()->first()->data['kind']);

        $application->update(['status' => 'accepted']);
        $this->putJson('/api/member/applications/'.$application->id, $this->application())->assertStatus(409);
        $this->deleteJson('/api/member/applications/'.$application->id)->assertStatus(409);

        $application->update(['status' => 'pending']);
        $this->deleteJson('/api/member/applications/'.$application->id)->assertOk();
        $this->assertDatabaseMissing('applications', ['id' => $application->id]);
    }

    public function test_dashboard_numbers(): void
    {
        $this->task(['assigned_student_id' => $this->student->id, 'status' => 'in_progress', 'deadline' => now()->addDays(2)->toDateString()]);
        $soon = $this->task(['assigned_student_id' => $this->student->id, 'status' => 'changes_requested', 'deadline' => now()->toDateString(), 'title' => 'Soon']);
        $this->task(['assigned_student_id' => $this->student->id, 'status' => 'under_review']);
        $done = $this->task(['assigned_student_id' => $this->student->id, 'status' => 'completed']);
        $waiting = $this->task(['assigned_student_id' => $this->student->id, 'status' => 'awaiting_admin_approval']);
        foreach ([[$done, 'paid'], [$waiting, 'received']] as [$t, $status]) {
            Payment::create(['task_id' => $t->id, 'company_id' => $this->company->id, 'student_id' => $this->student->id, 'gross_amount' => 100,
                'commission_percentage' => 10, 'commission_amount' => 10, 'student_amount' => 90, 'status' => $status, 'received_at' => now()]);
        }
        $this->task(['title' => 'Laravel job for you']);

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/dashboard')->assertOk()
            ->assertJsonPath('data.tasks.active', 3)
            ->assertJsonPath('data.tasks.completion_rate', 40)
            ->assertJsonPath('data.next_deadline.title', 'Soon')
            ->assertJsonPath('data.next_deadline.state', 'urgent')
            ->assertJsonPath('data.money.total_earned', '90.00')
            ->assertJsonPath('data.money.waiting_admin', '90.00')
            ->assertJsonPath('data.money.under_review', '90.00')
            ->assertJsonPath('data.recommendations.0.title', 'Laravel job for you')
            ->assertJsonPath('data.recommendations.0.match', 100);
    }

    public function test_my_tasks_shows_only_active_tasks_and_hides_other_students_tasks(): void
    {
        $this->task(['assigned_student_id' => $this->student->id, 'status' => 'in_progress']);
        $this->task(['assigned_student_id' => $this->student->id, 'status' => 'completed']);
        $other = $this->task(['assigned_student_id' => User::factory()->create(['role' => 'member'])->id, 'status' => 'in_progress']);

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/tasks')->assertOk()->assertJsonPath('data.meta.total', 1)->assertJsonPath('data.items.0.can_send', true);
        $this->getJson('/api/member/tasks/'.$other->id)->assertNotFound();
    }

    public function test_ai_plan_is_saved_on_the_task(): void
    {
        config(['services.gemini.key' => 'test-key']);
        $task = $this->task(['assigned_student_id' => $this->student->id, 'status' => 'in_progress']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode([
            'overview' => 'Build the API.', 'how_to_start' => ['Read the brief'], 'steps' => [['title' => 'Routes', 'details' => 'Write routes']],
            'schedule' => [['label' => 'Day 1', 'focus' => 'Setup', 'tasks' => ['Install Laravel']]], 'checklist' => ['Tests pass'], 'tips' => ['Commit often'],
        ])]]]]]])]);

        Sanctum::actingAs($this->student);
        $this->postJson('/api/member/tasks/'.$task->id.'/plan')->assertOk()
            ->assertJsonPath('data.plan.steps.0.title', 'Routes')
            ->assertJsonPath('data.plan.schedule.0.label', 'Day 1');
        $this->assertSame('Build the API.', $task->fresh()->student_plan['overview']);
    }

    public function test_profile_update_saves_skills_in_the_portfolio(): void
    {
        Sanctum::actingAs($this->student);
        $this->putJson('/api/member/profile', [
            'first_name' => 'Sara', 'last_name' => 'Khaled', 'email' => $this->student->email, 'phone' => '0790000000',
            'skills' => ['React', 'Laravel', ''],
        ])->assertOk()->assertJsonPath('data.full_name', 'Sara Khaled')->assertJsonPath('data.skills', ['React', 'Laravel']);
    }

    public function test_public_portfolio_page(): void
    {
        Sanctum::actingAs($this->student);
        $slug = $this->getJson('/api/member/portfolio')->assertOk()->json('data.slug');
        $this->putJson('/api/member/portfolio', ['headline' => 'Laravel developer', 'skills' => ['Laravel'], 'links' => [['label' => 'GitHub', 'url' => 'https://github.com/sara']]])->assertOk();

        $this->getJson('/api/portfolios/'.$slug)->assertOk()
            ->assertJsonPath('data.headline', 'Laravel developer')
            ->assertJsonMissingPath('data.student.email');
    }

    public function test_stripe_payout_flow_sends_the_student_share(): void
    {
        config(['services.stripe.secret' => 'sk_test_x']);
        $admin = User::factory()->create(['role' => 'admin']);
        $task = $this->task(['assigned_student_id' => $this->student->id, 'status' => 'awaiting_admin_approval']);
        $payment = Payment::create(['task_id' => $task->id, 'company_id' => $this->company->id, 'student_id' => $this->student->id,
            'gross_amount' => 100, 'commission_percentage' => 10, 'commission_amount' => 10, 'student_amount' => 90,
            'stripe_payment_intent_id' => 'pi_1', 'status' => 'received', 'received_at' => now()]);

        Http::fake([
            'api.stripe.com/v1/account' => Http::response(['country' => 'US']),
            'api.stripe.com/v2/core/accounts' => Http::response(['id' => 'acct_student']),
            'api.stripe.com/v1/account_links' => Http::response(['url' => 'https://connect.stripe.com/setup/x']),
            'api.stripe.com/v2/core/accounts/acct_student*' => Http::response(['id' => 'acct_student', 'configuration' => ['recipient' => ['capabilities' => ['stripe_balance' => ['stripe_transfers' => ['status' => 'active']]]]]]),
            'api.stripe.com/v1/payment_intents/pi_1' => Http::response(['latest_charge' => 'ch_1']),
            'api.stripe.com/v1/charges/ch_1*' => Http::response(['id' => 'ch_1', 'balance_transaction' => ['amount' => 14100, 'currency' => 'usd']]),
            'api.stripe.com/v1/transfers' => Http::response(['id' => 'tr_1']),
        ]);

        // Admin cannot pay before the student connects Stripe.
        $this->actingAs($admin)->postJson("/api/admin/payments/{$payment->id}/payout")->assertStatus(409);

        // The student connects a payout account.
        Sanctum::actingAs($this->student);
        $this->postJson('/api/member/payout/connect')->assertOk()->assertJsonPath('data.url', 'https://connect.stripe.com/setup/x');
        $this->assertSame('acct_student', $this->student->fresh()->stripe_account_id);
        Http::assertSent(fn ($r) => str_contains($r->url(), '/v2/core/accounts') && $r->hasHeader('Stripe-Version')
            && $r['dashboard'] === 'express' && $r['defaults']['responsibilities']['losses_collector'] === 'application'
            && $r['configuration']['recipient']['capabilities']['stripe_balance']['stripe_transfers']['requested'] === true);

        // Now the admin pays: 90% of the 141.00 USD that arrived.
        $this->actingAs($admin)->postJson("/api/admin/payments/{$payment->id}/payout")->assertOk();
        Http::assertSent(fn ($r) => str_contains($r->url(), '/transfers') && $r['amount'] == 12690 && $r['destination'] === 'acct_student' && $r['source_transaction'] === 'ch_1');

        $this->assertSame('completed', $task->fresh()->status);
        $this->assertSame('tr_1', $payment->fresh()->stripe_transfer_id);

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/payments')->assertOk()->assertJsonPath('data.items.0.status', 'paid')
            ->assertJsonPath('data.summary.total_earned', '90.00');
    }
}
