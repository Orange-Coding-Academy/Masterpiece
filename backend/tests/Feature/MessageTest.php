<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Messages between students, companies and the admin team. */
class MessageTest extends TestCase
{
    use RefreshDatabase;

    private User $student;
    private User $other;
    private User $company;
    private User $admin;
    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        $this->student = User::factory()->create(['role' => 'member', 'first_name' => 'Sara', 'last_name' => 'Ali']);
        $this->other = User::factory()->create(['role' => 'member', 'first_name' => 'Omar', 'last_name' => 'Hasan']);
        $this->company = User::factory()->create(['role' => 'company', 'approval_status' => 'approved', 'company_name' => 'Acme']);
        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->category = Category::create(['name' => 'Web', 'slug' => 'web', 'is_active' => true]);
    }

    private function task(array $changes = []): Task
    {
        return Task::create(array_merge([
            'company_id' => $this->company->id, 'category_id' => $this->category->id,
            'title' => 'Landing page', 'slug' => 'landing-'.uniqid(), 'description' => 'Build a landing page.',
            'budget' => 100, 'status' => 'open', 'deadline' => now()->addDays(10)->toDateString(),
        ], $changes));
    }

    public function test_company_asks_admin_for_a_category_and_admin_answers(): void
    {
        Sanctum::actingAs($this->company);
        $id = $this->postJson('/api/messages', [
            'to' => 'admin', 'subject' => 'Please add "Video Editing"', 'body' => 'We need a category for video tasks.',
        ])->assertCreated()->json('data.conversation.id');

        $this->assertSame(0, $this->admin->fresh()->notifications()->count());

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/messages/unread-count')->assertJsonPath('data.unread_count', 1);
        $this->getJson('/api/messages/'.$id)->assertOk()
            ->assertJsonPath('data.conversation.with.name', 'Acme')
            ->assertJsonPath('data.messages.0.mine', false)
            ->assertJsonPath('data.unread_count', 0);
        $this->postJson('/api/messages/'.$id.'/reply', ['body' => 'Done, you can use it now.'])->assertCreated();

        Sanctum::actingAs($this->company);
        $this->getJson('/api/messages')->assertOk()
            ->assertJsonPath('data.items.0.unread', true)
            ->assertJsonPath('data.items.0.with.name', 'TaskBridge admin');
        $this->getJson('/api/messages/'.$id)->assertJsonCount(2, 'data.messages');
    }

    public function test_student_asks_company_from_a_task_and_the_same_conversation_is_reused(): void
    {
        $task = $this->task();
        Sanctum::actingAs($this->student);

        $first = $this->postJson('/api/messages', ['to' => (string) $this->company->id, 'task_id' => $task->id, 'body' => 'Can I use React?'])
            ->assertCreated()->assertJsonPath('data.conversation.subject', 'About: Landing page')->json('data.conversation.id');
        $second = $this->postJson('/api/messages', ['to' => (string) $this->company->id, 'task_id' => $task->id, 'body' => 'And Tailwind?'])
            ->assertCreated()->json('data.conversation.id');

        $this->assertSame($first, $second);

        // Without a task the student cannot write to a company
        $this->postJson('/api/messages', ['to' => (string) $this->company->id, 'subject' => 'Hi', 'body' => 'Hello there'])->assertForbidden();

        Sanctum::actingAs($this->company);
        $this->getJson('/api/messages/'.$first)->assertJsonCount(2, 'data.messages')->assertJsonPath('data.conversation.with.name', 'Sara Ali');
        $this->postJson('/api/messages/'.$first.'/reply', ['body' => 'Yes, both are fine.'])->assertCreated();
    }

    public function test_company_can_message_only_students_who_worked_on_its_tasks(): void
    {
        $this->task(['status' => 'completed', 'assigned_student_id' => $this->student->id]);
        Sanctum::actingAs($this->company);

        $this->getJson('/api/messages/contacts')->assertJsonCount(1, 'data.people')->assertJsonPath('data.people.0.name', 'Sara Ali');

        $this->postJson('/api/messages', ['to' => (string) $this->student->id, 'subject' => 'Thank you', 'body' => 'Great work!'])->assertCreated();
        $this->postJson('/api/messages', ['to' => (string) $this->other->id, 'subject' => 'Hi', 'body' => 'Hello Omar'])->assertForbidden();
        $this->assertSame(1, $this->student->fresh()->notifications()->count());
    }

    public function test_people_outside_a_conversation_cannot_read_it(): void
    {
        Sanctum::actingAs($this->student);
        $id = $this->postJson('/api/messages', ['to' => 'admin', 'subject' => 'Payout', 'body' => 'I have a problem.'])->json('data.conversation.id');

        Sanctum::actingAs($this->other);
        $this->getJson('/api/messages/'.$id)->assertNotFound();
        $this->postJson('/api/messages/'.$id.'/reply', ['body' => 'hi'])->assertNotFound();

        Sanctum::actingAs($this->company);
        $this->getJson('/api/messages')->assertJsonCount(0, 'data.items');
    }

    public function test_admin_can_start_a_conversation_with_a_student(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/messages', ['to' => (string) $this->student->id, 'subject' => 'Welcome', 'body' => 'Tell us if you need help.'])
            ->assertCreated()->assertJsonPath('data.conversation.with.name', 'Sara Ali');

        Sanctum::actingAs($this->student);
        $this->getJson('/api/messages/unread-count')->assertJsonPath('data.unread_count', 1);
        $this->getJson('/api/messages')->assertJsonPath('data.items.0.with.name', 'TaskBridge admin');
    }
}
