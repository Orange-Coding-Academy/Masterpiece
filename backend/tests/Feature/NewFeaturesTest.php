<?php

namespace Tests\Feature;

use App\Models\Application;
use App\Models\Category;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

/**
 * Admin adds/edits members and companies, companies edit/delete tasks,
 * students send files and the AI reads them.
 */
class NewFeaturesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $company;
    private User $student;
    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->company = User::factory()->create([
            'role' => 'company', 'approval_status' => 'approved', 'company_name' => 'Acme',
            'first_name' => 'Rami', 'last_name' => 'Saleh',
        ]);
        $this->student = User::factory()->create(['role' => 'member', 'first_name' => 'Sara', 'last_name' => 'Ali']);
        $this->category = Category::create(['name' => 'Web', 'slug' => 'web', 'is_active' => true]);
        config(['services.gemini.key' => 'test-key']);
    }

    private function task(array $attributes = []): Task
    {
        return Task::create(array_merge([
            'company_id' => $this->company->id, 'category_id' => $this->category->id, 'title' => 'Build a contact form',
            'slug' => 'form-'.uniqid(), 'description' => 'A contact form in PHP', 'requirements' => 'Validate the email',
            'budget' => 100, 'status' => 'open',
        ], $attributes));
    }

    private function taskForm(array $changes = []): array
    {
        return array_merge([
            'title' => 'Build a landing page',
            'category_id' => $this->category->id,
            'description' => 'A one page website for a new coffee shop in Amman.',
            'requirements' => 'Responsive, contact form, menu section.',
            'expected_deliverables' => 'Source code and a short README.',
            'budget' => 150,
            'deadline' => now()->addDays(10)->toDateString(),
            'estimated_days' => 5,
            'required_skills' => ['HTML', 'CSS'],
            'required_tools' => ['VS Code', ''],
            'programming_languages' => ['JavaScript'],
            'workflow_instructions' => 'Share a draft after 2 days.',
            'coding_example' => '<section class="menu"></section>',
            'status' => 'open',
        ], $changes);
    }

    public function test_admin_adds_and_edits_a_member(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson('/api/admin/members', [
            'first_name' => 'Lina', 'last_name' => 'Hasan', 'email' => 'lina@example.com', 'phone' => '0790000000',
            'university' => 'JU', 'status' => 'active', 'password' => 'Password123',
        ])->assertCreated()->assertJsonPath('data.member.full_name', 'Lina Hasan');

        $member = User::where('email', 'lina@example.com')->first();
        $this->assertSame('member', $member->role);

        $this->putJson('/api/admin/members/'.$member->id, [
            'first_name' => 'Lina', 'last_name' => 'Khaled', 'email' => 'lina@example.com', 'phone' => '0790000000',
            'status' => 'active',
        ])->assertOk()->assertJsonPath('data.member.full_name', 'Lina Khaled');

        // The email must be unique.
        $this->postJson('/api/admin/members', [
            'first_name' => 'X', 'last_name' => 'Y', 'email' => 'lina@example.com', 'phone' => '0790000000',
            'status' => 'active', 'password' => 'Password123',
        ])->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_admin_adds_and_edits_a_company(): void
    {
        Storage::fake('public');
        Sanctum::actingAs($this->admin);

        $this->post('/api/admin/companies', [
            'company_name' => 'Nabd', 'company_industry' => 'Software', 'company_description' => 'We build apps for shops in Jordan.',
            'first_name' => 'Omar', 'last_name' => 'Ali', 'email' => 'omar@nabd.com', 'phone' => '0791111111',
            'approval_status' => 'approved', 'status' => 'active', 'password' => 'Password123',
            'company_logo' => UploadedFile::fake()->image('logo.png'),
        ], ['Accept' => 'application/json'])->assertCreated();

        $company = User::where('email', 'omar@nabd.com')->first();
        $this->assertSame('company', $company->role);
        $this->assertTrue($company->canPublishTasks());
        Storage::disk('public')->assertExists($company->company_logo);

        $this->putJson('/api/admin/companies/'.$company->id, [
            'company_name' => 'Nabd Digital', 'company_industry' => 'Software', 'company_description' => 'We build apps for shops in Jordan.',
            'first_name' => 'Omar', 'last_name' => 'Ali', 'email' => 'omar@nabd.com', 'phone' => '0791111111',
            'approval_status' => 'approved', 'status' => 'active',
        ])->assertOk()->assertJsonPath('data.company.company_name', 'Nabd Digital');
    }

    public function test_company_saves_all_task_fields(): void
    {
        Sanctum::actingAs($this->company);

        $response = $this->postJson('/api/company/tasks', $this->taskForm())->assertCreated();

        $task = Task::find($response->json('data.id'));
        $this->assertSame(['VS Code'], $task->required_tools);
        $this->assertSame(['JavaScript'], $task->programming_languages);
        $this->assertSame('Share a draft after 2 days.', $task->workflow_instructions);
        $this->assertSame(5, $task->estimated_days);
        $this->assertSame('open', $task->status);

        $this->postJson('/api/company/tasks', $this->taskForm(['status' => 'draft']))
            ->assertCreated()->assertJsonPath('data.status', 'draft');
    }

    public function test_company_edits_and_deletes_an_open_task(): void
    {
        Sanctum::actingAs($this->company);
        $task = $this->task();
        Application::create(['task_id' => $task->id, 'student_id' => $this->student->id, 'cover_letter' => 'Hi', 'status' => 'pending']);

        $this->putJson('/api/company/tasks/'.$task->id, $this->taskForm(['title' => 'New title for the task']))
            ->assertOk()->assertJsonPath('data.title', 'New title for the task');

        $this->deleteJson('/api/company/tasks/'.$task->id)->assertOk();
        $this->assertDatabaseMissing('tasks', ['id' => $task->id]);
        $this->assertSame(1, $this->student->notifications()->count());
    }

    public function test_company_cannot_change_a_task_after_a_student_is_accepted(): void
    {
        Sanctum::actingAs($this->company);

        $accepted = $this->task();
        Application::create(['task_id' => $accepted->id, 'student_id' => $this->student->id, 'cover_letter' => 'Hi', 'status' => 'accepted']);
        $this->deleteJson('/api/company/tasks/'.$accepted->id)->assertStatus(409);
        $this->putJson('/api/company/tasks/'.$accepted->id, $this->taskForm())->assertStatus(409);

        foreach (['in_progress', 'under_review', 'completed'] as $status) {
            $task = $this->task(['status' => $status]);
            $this->deleteJson('/api/company/tasks/'.$task->id)->assertStatus(409);
        }

        $this->assertSame(4, Task::count());
    }

    public function test_student_sends_files_and_the_ai_reads_them(): void
    {
        Storage::fake('public');
        $task = $this->task(['status' => 'in_progress', 'assigned_student_id' => $this->student->id]);

        // A zip with code inside, a library folder that must be skipped, and a PDF.
        $zipPath = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new ZipArchive();
        $zip->open($zipPath, ZipArchive::OVERWRITE);
        $zip->addFromString('project/contact.php', '<?php // CHECK_EMAIL filter_var($email, FILTER_VALIDATE_EMAIL);');
        $zip->addFromString('project/node_modules/lib.js', 'SHOULD_NOT_BE_READ');
        $zip->close();

        Sanctum::actingAs($this->student);
        $this->post('/api/member/tasks/'.$task->id.'/submit', [
            'submission_description' => 'I built the contact form and validated the email.',
            'submission_link' => 'https://example.com/demo',
            'files' => [
                UploadedFile::fake()->createWithContent('form.js', 'const READ_JS_FILE = true;'),
                new UploadedFile($zipPath, 'project.zip', 'application/zip', null, true),
                UploadedFile::fake()->createWithContent('report.pdf', '%PDF-1.4 test'),
            ],
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonCount(3, 'data.submission_files');

        $this->assertSame('under_review', $task->fresh()->status);
        $this->assertSame(1, $this->company->notifications()->count());

        Http::fake(['generativelanguage.googleapis.com/*' => Http::response([
            'candidates' => [['content' => ['parts' => [['text' => json_encode([
                'score' => 85, 'verdict' => 'meets', 'summary' => 'Good work.',
                'requirements_check' => [['requirement' => 'Validate the email', 'status' => 'met', 'note' => 'contact.php']],
                'met_requirements' => ['Validate the email'], 'missing_requirements' => [], 'suggestions' => [],
            ])]]]]],
        ])]);

        Sanctum::actingAs($this->company);
        $this->postJson('/api/company/reviews/'.$task->id.'/analyze')
            ->assertOk()
            ->assertJsonPath('data.ai.score', 85)
            ->assertJsonPath('data.ai.requirements_check.0.status', 'met');

        Http::assertSent(function ($request) {
            $body = json_encode($request->data());

            return str_contains($body, 'READ_JS_FILE')
                && str_contains($body, 'CHECK_EMAIL')
                && ! str_contains($body, 'SHOULD_NOT_BE_READ')
                && str_contains($body, 'application\/pdf');
        });

        $review = $task->fresh()->ai_review;
        $this->assertContains('form.js', $review['files_checked']);
        $this->assertContains('project.zip > project/contact.php', $review['files_checked']);
        $this->assertContains('report.pdf', $review['files_checked']);
    }

    public function test_only_the_assigned_student_can_submit(): void
    {
        $other = User::factory()->create(['role' => 'member']);
        $task = $this->task(['status' => 'in_progress', 'assigned_student_id' => $this->student->id]);

        Sanctum::actingAs($other);
        $this->postJson('/api/member/tasks/'.$task->id.'/submit', ['submission_description' => 'This is my work for the task.'])
            ->assertNotFound();
    }
}
