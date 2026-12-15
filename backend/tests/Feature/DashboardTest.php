<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-06-15 12:00:00');
        $this->admin = User::factory()->create(['role' => 'admin', 'created_at' => '2025-01-01']);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    private function paidTask(string $receivedAt, float $gross, float $commission): void
    {
        $company = User::factory()->create(['role' => 'company', 'created_at' => '2025-01-01']);
        $student = User::factory()->create(['role' => 'member', 'created_at' => '2025-01-01']);
        $task = Task::create([
            'company_id' => $company->id, 'assigned_student_id' => $student->id, 'title' => 'Task', 'slug' => 'task-'.uniqid(),
            'description' => 'D', 'budget' => $gross, 'status' => 'completed', 'created_at' => '2025-01-01',
        ]);
        Payment::create([
            'task_id' => $task->id, 'company_id' => $company->id, 'student_id' => $student->id,
            'gross_amount' => $gross, 'commission_percentage' => 10, 'commission_amount' => $commission,
            'student_amount' => $gross - $commission, 'status' => 'received', 'received_at' => $receivedAt,
        ]);
    }

    public function test_reports_only_count_records_inside_the_selected_dates(): void
    {
        User::factory()->create(['role' => 'member', 'created_at' => '2026-03-10']);
        User::factory()->create(['role' => 'member', 'created_at' => '2026-03-20']);
        User::factory()->create(['role' => 'member', 'created_at' => '2026-04-05']);
        $this->paidTask('2026-03-15 10:00:00', 100, 10);
        $this->paidTask('2026-04-15 10:00:00', 40, 6);

        $this->actingAs($this->admin)->getJson('/api/admin/overview?date_from=2026-03-01&date_to=2026-03-31')
            ->assertOk()
            ->assertJsonPath('data.period.date_from', '2026-03-01')
            ->assertJsonPath('data.period.date_to', '2026-03-31')
            ->assertJsonPath('data.members.new', 2)
            ->assertJsonPath('data.finance.commission_revenue', '10.00')
            ->assertJsonPath('data.finance.gross_received', '100.00');

        $this->actingAs($this->admin)->getJson('/api/admin/dashboard/charts?date_from=2026-03-01&date_to=2026-03-31')
            ->assertOk()
            ->assertJsonCount(31, 'data.labels')
            ->assertJsonPath('data.period.grouping', 'day');
    }

    public function test_without_dates_the_last_30_days_are_used(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/overview')
            ->assertOk()
            ->assertJsonPath('data.period.date_from', '2026-05-17')
            ->assertJsonPath('data.period.date_to', '2026-06-15')
            ->assertJsonPath('data.period.days', 30);
    }

    public function test_long_periods_are_grouped_by_month(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/dashboard/charts?date_from=2026-01-01&date_to=2026-06-15')
            ->assertOk()->assertJsonPath('data.period.grouping', 'week');

        $this->actingAs($this->admin)->getJson('/api/admin/dashboard/charts?date_from=2025-01-01&date_to=2025-12-31')
            ->assertOk()->assertJsonPath('data.period.grouping', 'month')->assertJsonCount(12, 'data.labels');
    }

    public function test_end_date_before_start_date_is_rejected(): void
    {
        $this->actingAs($this->admin)->getJson('/api/admin/overview?date_from=2026-05-10&date_to=2026-05-01')
            ->assertStatus(422)->assertJsonValidationErrors('date_to');
        $this->actingAs($this->admin)->getJson('/api/admin/overview?date_from=10-05-2026')
            ->assertStatus(422)->assertJsonValidationErrors('date_from');
    }
}
