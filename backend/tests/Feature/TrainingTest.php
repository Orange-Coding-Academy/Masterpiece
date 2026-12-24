<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Portfolio;
use App\Models\Training;
use App\Models\TrainingApplication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Training opportunities: the company posts them, students apply, the admin watches. */
class TrainingTest extends TestCase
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
        Portfolio::create(['student_id' => $this->student->id, 'skills' => ['PHP'], 'completed_projects' => []]);
    }

    private function form(array $changes = []): array
    {
        return array_merge([
            'title' => 'Front-end Internship',
            'category_id' => $this->category->id,
            'description' => 'Eight weeks with our web team on real client projects, with a mentor.',
            'what_you_will_learn' => "React components\nCode reviews",
            'requirements' => 'Basic JavaScript',
            'skills' => ['React', 'JavaScript', 'React'],
            'mode' => 'hybrid',
            'location' => 'Amman',
            'duration_weeks' => 8,
            'start_date' => now()->addDays(20)->toDateString(),
            'deadline' => now()->addDays(10)->toDateString(),
            'seats' => 1,
        ], $changes);
    }

    private function training(array $changes = []): Training
    {
        $data = array_merge($this->form(), ['company_id' => $this->company->id, 'slug' => 'tr-'.uniqid(), 'status' => 'open', 'skills' => ['React']], $changes);

        return Training::create($data);
    }

    private function apply(Training $training)
    {
        return $this->postJson('/api/member/trainings/'.$training->id.'/apply', [
            'cover_letter' => 'I want to learn React in a real team and I can attend the full eight weeks.',
            'links' => ['https://github.com/sara', ''],
        ]);
    }

    public function test_company_posts_a_training_and_it_shows_on_the_public_page(): void
    {
        Sanctum::actingAs($this->company);

        $this->postJson('/api/company/trainings', $this->form(['location' => '']))->assertStatus(422)->assertJsonValidationErrors('location');
        $this->postJson('/api/company/trainings', $this->form(['deadline' => now()->subDay()->toDateString()]))->assertStatus(422)->assertJsonValidationErrors('deadline');

        $this->postJson('/api/company/trainings', $this->form())->assertCreated()
            ->assertJsonPath('data.skills', ['React', 'JavaScript'])
            ->assertJsonPath('data.status', 'open');

        // Remote trainings need no city.
        $this->postJson('/api/company/trainings', $this->form(['title' => 'Remote data training', 'mode' => 'remote', 'location' => 'Ignored']))
            ->assertCreated()->assertJsonPath('data.location', null);

        $this->getJson('/api/trainings')->assertOk()->assertJsonPath('data.meta.total', 2);
        $this->getJson('/api/trainings?mode=remote')->assertOk()->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.title', 'Remote data training');
        $slug = Training::where('title', 'Front-end Internship')->value('slug');
        $this->getJson('/api/trainings/'.$slug)->assertOk()->assertJsonPath('data.company.name', 'Acme')->assertJsonPath('data.seats_left', 1);
    }

    public function test_closed_and_expired_trainings_are_hidden(): void
    {
        $this->training(['title' => 'Open one']);
        $closed = $this->training(['title' => 'Closed one', 'status' => 'closed']);
        $old = $this->training(['title' => 'Old one', 'deadline' => now()->subDay()->toDateString()]);

        $titles = collect($this->getJson('/api/trainings')->json('data.items'))->pluck('title');
        $this->assertSame(['Open one'], $titles->all());
        $this->getJson('/api/trainings/'.$closed->slug)->assertNotFound();

        Sanctum::actingAs($this->student);
        $this->apply($old)->assertStatus(409);
    }

    public function test_student_applies_once_and_can_delete_while_pending(): void
    {
        $training = $this->training();
        $this->apply($training)->assertUnauthorized();

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/trainings/'.$training->id.'/apply')->assertOk()
            ->assertJsonPath('data.student.name', 'Sara Ali')->assertJsonPath('data.already_applied', false);

        $this->apply($training)->assertCreated()->assertJsonPath('data.links', ['https://github.com/sara']);
        $this->apply($training)->assertStatus(409);
        $this->assertSame('new_training_application', $this->company->notifications()->first()->data['kind']);

        $list = $this->getJson('/api/member/training-applications')->assertOk()->assertJsonPath('data.counts.pending', 1);
        $id = $list->json('data.items.0.id');
        $this->assertNull($list->json('data.items.0.company_email'));

        $this->deleteJson('/api/member/training-applications/'.$id)->assertOk();
        $this->assertSame(0, TrainingApplication::count());
        $this->assertContains('training_application_withdrawn', $this->company->notifications()->get()->pluck('data.kind'));
    }

    public function test_company_accepts_and_completes_and_the_training_goes_to_the_portfolio(): void
    {
        $training = $this->training(['seats' => 1, 'skills' => ['React', 'Testing']]);
        $other = User::factory()->create(['role' => 'member']);

        Sanctum::actingAs($this->student);
        $this->apply($training)->assertCreated();
        Sanctum::actingAs($other);
        $this->apply($training)->assertCreated();

        $mine = TrainingApplication::where('student_id', $this->student->id)->first();
        $theirs = TrainingApplication::where('student_id', $other->id)->first();

        // Another company cannot answer.
        Sanctum::actingAs(User::factory()->create(['role' => 'company', 'approval_status' => 'approved']));
        $this->postJson('/api/company/training-applications/'.$mine->id.'/accept')->assertNotFound();

        Sanctum::actingAs($this->company);
        $this->getJson('/api/company/trainings/'.$training->id)->assertOk()->assertJsonCount(2, 'data.applications');
        $this->postJson('/api/company/training-applications/'.$mine->id.'/complete')->assertStatus(409); // not accepted yet

        $this->postJson('/api/company/training-applications/'.$mine->id.'/accept', ['note' => 'Welcome'])->assertOk()
            ->assertJsonPath('data.status', 'accepted');
        $this->assertSame('closed', $training->fresh()->status); // the only seat is taken
        $this->postJson('/api/company/training-applications/'.$theirs->id.'/accept')->assertStatus(409);
        $this->postJson('/api/company/training-applications/'.$theirs->id.'/reject')->assertOk();
        $this->assertSame('training_rejected', $other->notifications()->first()->data['kind']);

        // The company cannot delete a training after accepting students.
        $this->deleteJson('/api/company/trainings/'.$training->id)->assertStatus(409);

        $this->postJson('/api/company/training-applications/'.$mine->id.'/complete')->assertOk()
            ->assertJsonPath('data.status', 'completed');

        $portfolio = Portfolio::where('student_id', $this->student->id)->first();
        $this->assertSame('training', $portfolio->completed_projects[0]['type']);
        $this->assertSame($training->id, $portfolio->completed_projects[0]['training_id']);
        $this->assertEqualsCanonicalizing(['PHP', 'React', 'Testing'], $portfolio->skills);

        Sanctum::actingAs($this->student);
        $this->getJson('/api/member/training-applications')->assertOk()
            ->assertJsonPath('data.items.0.status', 'completed')
            ->assertJsonPath('data.items.0.company_email', $this->company->email);
        $this->getJson('/api/member/portfolio')->assertOk()->assertJsonPath('data.projects.0.type', 'training');
    }

    public function test_admin_closes_and_deletes_a_training(): void
    {
        $training = $this->training();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));

        $this->getJson('/api/admin/trainings')->assertOk()->assertJsonPath('data.meta.total', 1)->assertJsonPath('data.stats.open', 1);
        $this->patchJson('/api/admin/trainings/'.$training->id.'/status', ['status' => 'closed'])->assertOk();
        $this->assertSame('closed', $training->fresh()->status);
        $this->assertSame('training_status', $this->company->notifications()->first()->data['kind']);

        $this->deleteJson('/api/admin/trainings/'.$training->id)->assertOk();
        $this->assertSame(0, Training::count());
    }
}
