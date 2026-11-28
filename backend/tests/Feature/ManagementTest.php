<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Portfolio;
use App\Models\Skill;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    private function task(User $company, array $attributes = []): Task
    {
        return Task::create(array_merge([
            'company_id' => $company->id,
            'title' => 'Build a landing page',
            'slug' => 'build-a-landing-page-'.uniqid(),
            'description' => 'Description',
            'budget' => 100,
            'status' => 'open',
        ], $attributes));
    }

    /* ---------------- Members ---------------- */

    public function test_members_list_search_filter_and_suspend(): void
    {
        $lina = User::factory()->create(['role' => 'member', 'first_name' => 'Lina', 'name' => 'Lina Haddad', 'email' => 'lina@x.com']);
        User::factory()->create(['role' => 'member', 'name' => 'Omar Saleh', 'status' => 'suspended']);
        User::factory()->create(['role' => 'company', 'name' => 'Lina Company']); // must not appear

        $this->actingAs($this->admin)->getJson('/api/admin/members?search=lina')
            ->assertOk()->assertJsonCount(1, 'data.items')->assertJsonPath('data.stats.total', 2);

        $this->actingAs($this->admin)->getJson('/api/admin/members?status=suspended')
            ->assertOk()->assertJsonCount(1, 'data.items');

        $lina->createToken('test');
        $this->actingAs($this->admin)->patchJson("/api/admin/members/{$lina->id}/status", ['status' => 'suspended'])
            ->assertOk()->assertJsonPath('data.member.status', 'suspended');
        $this->assertSame('suspended', $lina->fresh()->status);
        $this->assertSame(0, $lina->tokens()->count()); // access revoked

        $this->actingAs($this->admin)->patchJson("/api/admin/members/{$lina->id}/status", ['status' => 'active'])->assertOk();
        $this->assertSame('active', $lina->fresh()->status);
    }

    /* ---------------- Companies ---------------- */

    public function test_company_approval_and_rejection(): void
    {
        $company = User::factory()->create(['role' => 'company', 'company_name' => 'Acme', 'approval_status' => 'pending']);

        $this->actingAs($this->admin)->getJson('/api/admin/companies?approval=pending')->assertOk()->assertJsonCount(1, 'data.items');

        $this->actingAs($this->admin)->patchJson("/api/admin/companies/{$company->id}/approval", ['approval_status' => 'approved'])
            ->assertOk()->assertJsonPath('data.stats.approved', 1);
        $this->assertTrue($company->fresh()->canPublishTasks());

        $other = User::factory()->create(['role' => 'company', 'approval_status' => 'pending']);
        $this->actingAs($this->admin)->patchJson("/api/admin/companies/{$other->id}/approval", ['approval_status' => 'rejected'])->assertOk();
        $this->assertSame('rejected', $other->fresh()->approval_status);

        // Already approved → business conflict.
        $this->actingAs($this->admin)->patchJson("/api/admin/companies/{$company->id}/approval", ['approval_status' => 'approved'])->assertStatus(409);
    }

    /* ---------------- Categories ---------------- */

    public function test_category_crud_with_unique_names_and_safe_delete(): void
    {
        $res = $this->actingAs($this->admin)->postJson('/api/admin/categories', ['name' => 'UI/UX Design', 'description' => 'Design', 'is_active' => true])
            ->assertCreated()->assertJsonPath('data.slug', 'uiux-design');
        $id = $res->json('data.id');

        $this->actingAs($this->admin)->postJson('/api/admin/categories', ['name' => 'UI/UX Design', 'is_active' => true])
            ->assertStatus(422)->assertJsonValidationErrors(['name']);
        $this->actingAs($this->admin)->postJson('/api/admin/categories', ['is_active' => true])
            ->assertStatus(422)->assertJsonPath('message', 'Validation failed.');

        $this->actingAs($this->admin)->getJson("/api/admin/categories/{$id}")->assertOk()->assertJsonPath('data.name', 'UI/UX Design');
        $this->actingAs($this->admin)->putJson("/api/admin/categories/{$id}", ['name' => 'Product Design', 'is_active' => false])
            ->assertOk()->assertJsonPath('data.slug', 'product-design')->assertJsonPath('data.is_active', false);

        // In use → cannot be deleted.
        $company = User::factory()->create(['role' => 'company']);
        $this->task($company, ['category_id' => $id]);
        $this->actingAs($this->admin)->deleteJson("/api/admin/categories/{$id}")->assertStatus(409);

        $unused = Category::create(['name' => 'Unused', 'slug' => 'unused', 'is_active' => true]);
        $this->actingAs($this->admin)->deleteJson("/api/admin/categories/{$unused->id}")->assertOk();
        $this->assertDatabaseMissing('categories', ['id' => $unused->id]);
    }

    public function test_public_categories_only_show_active_ones(): void
    {
        Category::create(['name' => 'Active', 'slug' => 'active', 'is_active' => true]);
        Category::create(['name' => 'Hidden', 'slug' => 'hidden', 'is_active' => false]);

        $this->getJson('/api/categories')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Active');
    }

    /* ---------------- Skills ---------------- */

    public function test_skill_crud_and_referenced_skills_cannot_be_deleted(): void
    {
        $id = $this->actingAs($this->admin)->postJson('/api/admin/skills', ['name' => 'Laravel', 'category' => 'Development'])
            ->assertCreated()->json('data.id');
        $this->actingAs($this->admin)->postJson('/api/admin/skills', ['name' => 'Laravel'])->assertStatus(422);
        $this->actingAs($this->admin)->putJson("/api/admin/skills/{$id}", ['name' => 'Laravel 12', 'category' => 'Development'])
            ->assertOk()->assertJsonPath('data.slug', 'laravel-12');

        $company = User::factory()->create(['role' => 'company']);
        $task = $this->task($company, ['required_skills' => [$id]]);
        $this->actingAs($this->admin)->deleteJson("/api/admin/skills/{$id}")->assertStatus(409);

        $task->update(['required_skills' => []]);
        $student = User::factory()->create(['role' => 'member']);
        Portfolio::create(['student_id' => $student->id, 'skills' => [$id]]);
        $this->actingAs($this->admin)->deleteJson("/api/admin/skills/{$id}")->assertStatus(409);

        Portfolio::query()->delete();
        $this->actingAs($this->admin)->deleteJson("/api/admin/skills/{$id}")->assertOk();
        $this->assertDatabaseMissing('skills', ['id' => $id]);
    }

    /* ---------------- Tasks & applications ---------------- */

    public function test_tasks_filter_by_company_and_show_resolved_skills(): void
    {
        $php = Skill::create(['name' => 'PHP', 'slug' => 'php']);
        $a = User::factory()->create(['role' => 'company', 'company_name' => 'A']);
        $b = User::factory()->create(['role' => 'company', 'company_name' => 'B']);
        $task = $this->task($a, ['required_skills' => [$php->id], 'status' => 'completed']);
        $this->task($b);

        $this->actingAs($this->admin)->getJson("/api/admin/tasks?company_id={$a->id}")->assertOk()->assertJsonCount(1, 'data.items');
        $this->actingAs($this->admin)->getJson('/api/admin/tasks?status=completed')->assertOk()->assertJsonCount(1, 'data.items');
        $this->actingAs($this->admin)->getJson("/api/admin/tasks/{$task->id}")
            ->assertOk()->assertJsonPath('data.required_skills.0.name', 'PHP')->assertJsonPath('data.company.name', 'A');
    }

    public function test_applications_filter_by_company_through_the_task(): void
    {
        $a = User::factory()->create(['role' => 'company']);
        $b = User::factory()->create(['role' => 'company']);
        $student = User::factory()->create(['role' => 'member']);
        $taskA = $this->task($a);
        $taskB = $this->task($b);
        $taskA->applications()->create(['student_id' => $student->id, 'cover_letter' => 'Hi']);
        $taskB->applications()->create(['student_id' => $student->id]);

        $this->actingAs($this->admin)->getJson("/api/admin/applications?company_id={$a->id}")->assertOk()->assertJsonCount(1, 'data.items');
        $this->actingAs($this->admin)->getJson("/api/admin/applications?task_id={$taskB->id}")->assertOk()->assertJsonCount(1, 'data.items');
    }
}
