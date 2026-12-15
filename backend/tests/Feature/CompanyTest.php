<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Category;
use App\Models\CommissionRule;
use App\Models\Payment;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CompanyTest extends TestCase
{
    use RefreshDatabase;

    private User $company;

    private User $student;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();

        $this->company = User::factory()->create([
            'role' => 'company', 'approval_status' => 'approved', 'company_name' => 'Acme',
            'first_name' => 'Rami', 'last_name' => 'Saleh', 'company_industry' => 'Software',
            'company_description' => 'We build websites for small shops.', 'phone' => '+962790000000',
        ]);
        $this->student = User::factory()->create(['role' => 'member', 'first_name' => 'Sara', 'last_name' => 'Ali']);
        $this->category = Category::create(['name' => 'Design', 'slug' => 'design', 'is_active' => true]);

        CommissionRule::create(['name' => 'Small', 'min_amount' => 0, 'max_amount' => 49.99, 'percentage' => 15, 'is_active' => true]);
        CommissionRule::create(['name' => 'Standard', 'min_amount' => 50, 'max_amount' => null, 'percentage' => 10, 'is_active' => true]);

        config(['services.stripe.secret' => 'sk_test_123', 'services.stripe.webhook_secret' => 'whsec_test', 'services.stripe.currency' => 'jod']);
        config(['services.gemini.key' => 'test-key']);
    }

    private function task(array $attributes = []): Task
    {
        // created_at is not mass assignable, so it is saved separately.
        $createdAt = $attributes['created_at'] ?? null;
        unset($attributes['created_at']);

        $task = Task::create(array_merge([
            'company_id' => $this->company->id, 'category_id' => $this->category->id, 'title' => 'Design a logo',
            'slug' => 'logo-'.uniqid(), 'description' => 'A logo for a cafe', 'requirements' => 'SVG and PNG files',
            'budget' => 100, 'status' => 'open',
        ], $attributes));

        if ($createdAt) {
            $task->forceFill(['created_at' => $createdAt])->save();
        }

        return $task;
    }

    private function submittedTask(): Task
    {
        return $this->task([
            'status' => 'under_review', 'assigned_student_id' => $this->student->id,
            'submission_description' => 'I made the logo in SVG and PNG.', 'submitted_at' => now(),
        ]);
    }

    private function stripeSession(Task $task, string $status = 'paid'): array
    {
        return [
            'id' => 'cs_test_1', 'payment_status' => $status, 'payment_intent' => 'pi_test_1',
            'metadata' => ['task_id' => (string) $task->id, 'company_id' => (string) $task->company_id],
        ];
    }

    public function test_only_companies_can_use_the_company_api(): void
    {
        $this->getJson('/api/company/tasks')->assertUnauthorized();
        $this->actingAs($this->student)->getJson('/api/company/dashboard')->assertForbidden();
        $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/company/tasks')->assertForbidden();
    }

    public function test_dashboard_reports_follow_the_selected_dates(): void
    {
        $this->task(['created_at' => '2026-03-05']);
        $done = $this->task(['status' => 'completed', 'assigned_student_id' => $this->student->id, 'created_at' => '2026-03-06', 'completed_at' => '2026-03-20']);
        Payment::create([
            'task_id' => $done->id, 'company_id' => $this->company->id, 'student_id' => $this->student->id,
            'gross_amount' => 100, 'commission_percentage' => 10, 'commission_amount' => 10, 'student_amount' => 90,
            'status' => 'received', 'received_at' => '2026-03-20 10:00:00',
        ]);
        $this->submittedTask();
        $this->task(['created_at' => '2026-05-01']); // outside the dates

        $this->actingAs($this->company)->getJson('/api/company/dashboard?date_from=2026-03-01&date_to=2026-03-31')
            ->assertOk()
            ->assertJsonPath('data.stats.tasks_posted', 2)
            ->assertJsonPath('data.stats.tasks_completed', 1)
            ->assertJsonPath('data.stats.completion_rate', 50)
            ->assertJsonPath('data.stats.under_review_tasks', 1)
            ->assertJsonPath('data.finance.total_paid', '100.00')
            ->assertJsonPath('data.finance.amount_to_review', '100.00')
            ->assertJsonPath('data.top_members.0.name', 'Sara Ali')
            ->assertJsonCount(31, 'data.charts.labels');
    }

    public function test_company_lists_filters_and_creates_tasks(): void
    {
        $this->task();
        $this->task(['status' => 'completed']);

        $this->actingAs($this->company)->getJson('/api/company/tasks?status=open')
            ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.counts.completed', 1);

        $this->actingAs($this->company)->postJson('/api/company/tasks', [
            'title' => 'Write product descriptions',
            'category_id' => $this->category->id,
            'description' => 'Write 10 short product descriptions for our online shop.',
            'requirements' => 'English, 80 words each',
            'expected_deliverables' => 'One Word document',
            'budget' => 40,
            'deadline' => now()->addWeek()->toDateString(),
            'required_skills' => ['Copywriting'],
        ])->assertCreated()->assertJsonPath('data.status', 'open')->assertJsonPath('data.required_skills.0', 'Copywriting');

        $this->actingAs($this->company)->postJson('/api/company/tasks', [])->assertStatus(422)->assertJsonValidationErrors(['title', 'budget', 'deadline']);
    }

    public function test_pending_company_cannot_publish_tasks(): void
    {
        $pending = User::factory()->create(['role' => 'company', 'approval_status' => 'pending']);

        $this->actingAs($pending)->postJson('/api/company/tasks', ['title' => 'x'])->assertForbidden();
    }

    public function test_accepting_an_application_assigns_the_student_and_rejects_the_others(): void
    {
        $task = $this->task();
        $chosen = Application::create(['task_id' => $task->id, 'student_id' => $this->student->id, 'status' => 'pending']);
        $other = Application::create(['task_id' => $task->id, 'student_id' => User::factory()->create(['role' => 'member'])->id, 'status' => 'pending']);

        $this->actingAs($this->company)->postJson("/api/company/applications/{$chosen->id}/accept", ['feedback' => 'Welcome!'])
            ->assertOk()->assertJsonPath('data.status', 'accepted');

        $this->assertSame('in_progress', $task->fresh()->status);
        $this->assertSame($this->student->id, $task->fresh()->assigned_student_id);
        $this->assertSame('rejected', $other->fresh()->status);

        // Answering twice is not allowed.
        $this->actingAs($this->company)->postJson("/api/company/applications/{$chosen->id}/reject")->assertStatus(409);
    }

    public function test_company_cannot_see_other_companies_applications(): void
    {
        $otherCompany = User::factory()->create(['role' => 'company', 'approval_status' => 'approved']);
        $task = $this->task(['company_id' => $otherCompany->id]);
        $application = Application::create(['task_id' => $task->id, 'student_id' => $this->student->id, 'status' => 'pending']);

        $this->actingAs($this->company)->getJson("/api/company/applications/{$application->id}")->assertNotFound();
        $this->actingAs($this->company)->getJson('/api/company/applications')->assertJsonCount(0, 'data.items');
    }

    public function test_ai_review_saves_the_score(): void
    {
        $task = $this->submittedTask();

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [['content' => ['parts' => [['text' => json_encode([
                    'score' => 86, 'verdict' => 'meets', 'summary' => 'Good work.',
                    'met_requirements' => ['SVG file'], 'missing_requirements' => [], 'suggestions' => ['Add a dark version'],
                ])]]]]],
            ]),
        ]);

        $this->actingAs($this->company)->postJson("/api/company/reviews/{$task->id}/analyze")
            ->assertOk()->assertJsonPath('data.ai.score', 86)->assertJsonPath('data.ai.verdict', 'meets');

        $this->assertSame(86, $task->fresh()->ai_score);
    }

    public function test_ai_review_explains_when_it_is_not_set_up(): void
    {
        config(['services.gemini.key' => null]);
        $task = $this->submittedTask();

        $this->actingAs($this->company)->postJson("/api/company/reviews/{$task->id}/analyze")
            ->assertStatus(503)->assertJsonPath('success', false);
    }

    public function test_company_can_request_changes(): void
    {
        $task = $this->submittedTask();

        $this->actingAs($this->company)->postJson("/api/company/reviews/{$task->id}/changes", ['feedback' => 'short'])->assertStatus(422);

        $this->actingAs($this->company)->postJson("/api/company/reviews/{$task->id}/changes", ['feedback' => 'Please add the PNG version too.'])
            ->assertOk()->assertJsonPath('data.status', 'changes_requested');

        $this->assertSame('Please add the PNG version too.', $task->fresh()->revision_feedback);
    }

    public function test_pay_opens_a_stripe_checkout_page_in_the_right_currency_unit(): void
    {
        $task = $this->submittedTask();
        Http::fake(['api.stripe.com/*' => Http::response(['id' => 'cs_test_1', 'url' => 'https://checkout.stripe.com/c/pay/cs_test_1'])]);

        $this->actingAs($this->company)->postJson("/api/company/reviews/{$task->id}/pay")
            ->assertOk()->assertJsonPath('data.checkout_url', 'https://checkout.stripe.com/c/pay/cs_test_1');

        Http::assertSent(function ($request) {
            // 100 JOD = 100000 (Stripe counts JOD in thousandths)
            return str_contains($request->url(), '/checkout/sessions')
                && $request['line_items'][0]['price_data']['unit_amount'] === 100000
                && $request['line_items'][0]['price_data']['currency'] === 'jod';
        });
    }

    public function test_confirming_a_paid_session_completes_the_task_once(): void
    {
        $task = $this->submittedTask();
        Http::fake(['api.stripe.com/*' => Http::response($this->stripeSession($task))]);

        $this->actingAs($this->company)->postJson('/api/company/payments/confirm', ['session_id' => 'cs_test_1'])
            ->assertOk()->assertJsonPath('data.task_id', $task->id);

        $this->assertSame('awaiting_admin_approval', $task->fresh()->status);
        $payment = Payment::where('task_id', $task->id)->first();
        $this->assertSame('received', $payment->status);
        $this->assertSame('10.00', $payment->commission_amount);
        $this->assertSame('90.00', $payment->student_amount);

        // A second call does not create a second payment.
        $this->actingAs($this->company)->postJson('/api/company/payments/confirm', ['session_id' => 'cs_test_1'])->assertOk();
        $this->assertSame(1, Payment::count());
        $this->assertSame(1, $this->company->notifications()->where('data', 'like', '%payment_completed%')->count());
    }

    public function test_unpaid_or_foreign_sessions_are_refused(): void
    {
        $task = $this->submittedTask();

        Http::fake(['api.stripe.com/*' => Http::response($this->stripeSession($task, 'unpaid'))]);
        $this->actingAs($this->company)->postJson('/api/company/payments/confirm', ['session_id' => 'cs_test_1'])->assertStatus(409);

        $other = User::factory()->create(['role' => 'company', 'approval_status' => 'approved']);
        $this->actingAs($other)->postJson('/api/company/payments/confirm', ['session_id' => 'cs_test_1'])->assertForbidden();
        $this->assertSame('under_review', $task->fresh()->status);
    }

    public function test_stripe_webhook_needs_a_valid_signature(): void
    {
        $task = $this->submittedTask();
        $payload = json_encode(['type' => 'checkout.session.completed', 'data' => ['object' => $this->stripeSession($task)]]);

        $this->call('POST', '/api/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => 't='.time().',v1=wrong', 'CONTENT_TYPE' => 'application/json'], $payload)
            ->assertStatus(400);

        $time = time();
        $signature = hash_hmac('sha256', $time.'.'.$payload, 'whsec_test');
        $this->call('POST', '/api/stripe/webhook', [], [], [], ['HTTP_STRIPE_SIGNATURE' => "t={$time},v1={$signature}", 'CONTENT_TYPE' => 'application/json'], $payload)
            ->assertOk();

        $this->assertSame('awaiting_admin_approval', $task->fresh()->status);
    }

    public function test_payments_page_shows_totals_and_filters(): void
    {
        $this->submittedTask();
        $this->task(['status' => 'in_progress', 'assigned_student_id' => $this->student->id, 'budget' => 40]);
        $this->task(); // open: not on the payments page

        $this->actingAs($this->company)->getJson('/api/company/payments')
            ->assertOk()
            ->assertJsonCount(2, 'data.items')
            ->assertJsonPath('data.summary.awaiting_amount', '100.00')
            ->assertJsonPath('data.summary.in_progress_amount', '40.00');

        $this->actingAs($this->company)->getJson('/api/company/payments?status=awaiting_payment')
            ->assertJsonCount(1, 'data.items')->assertJsonPath('data.items.0.payment_status', 'awaiting_payment');
    }

    public function test_notifications_can_be_marked_as_read(): void
    {
        $this->company->notify(new TaskBridgeNotification('new_application', 'New application', 'Sara applied.', '/company/applications'));
        $this->company->notify(new TaskBridgeNotification('task_submitted', 'Task ready', 'Review it.', '/company/reviews/1'));

        $this->actingAs($this->company)->getJson('/api/notifications/unread-count')->assertJsonPath('data.unread_count', 2);

        $id = $this->company->notifications()->first()->id;
        $this->actingAs($this->company)->patchJson("/api/notifications/{$id}/read")->assertOk()->assertJsonPath('data.unread_count', 1);

        $this->actingAs($this->company)->getJson('/api/notifications?filter=unread')->assertJsonCount(1, 'data.items');

        $this->actingAs($this->company)->postJson('/api/notifications/read-all')->assertOk();
        $this->actingAs($this->company)->getJson('/api/notifications/unread-count')->assertJsonPath('data.unread_count', 0);
    }

    public function test_company_updates_account_logo_and_password(): void
    {
        Storage::fake('public');

        $this->actingAs($this->company)->post('/api/company/account', [
            '_method' => 'PUT',
            'first_name' => 'Rami', 'last_name' => 'Saleh', 'email' => 'rami@acme.test', 'phone' => '+962791111111',
            'company_name' => 'Acme Studio', 'company_industry' => 'Design',
            'company_description' => 'We design brands for small shops in Amman.',
            'logo' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.company_name', 'Acme Studio');

        $this->assertNotNull($this->company->fresh()->company_logo);
        Storage::disk('public')->assertExists($this->company->fresh()->company_logo);

        $this->actingAs($this->company)->putJson('/api/company/account/password', [
            'current_password' => 'wrong', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123',
        ])->assertStatus(422)->assertJsonValidationErrors('current_password');

        $this->actingAs($this->company)->putJson('/api/company/account/password', [
            'current_password' => 'password', 'password' => 'NewPass123', 'password_confirmation' => 'NewPass123',
        ])->assertOk();
    }
}
