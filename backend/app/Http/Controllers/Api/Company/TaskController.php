<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Category;
use App\Models\Skill;
use App\Models\Task;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The company's own tasks.
 *
 *   GET  /api/company/tasks            list (filter by status, search, pages)
 *   GET  /api/company/tasks/options    categories and skills for the "new task" form
 *   POST   /api/company/tasks          publish a new task (or save a draft)
 *   GET    /api/company/tasks/{id}     one task with its details
 *   PUT    /api/company/tasks/{id}     edit a task (only while open, nobody accepted)
 *   DELETE /api/company/tasks/{id}     delete a task (only while open, nobody accepted)
 */
class TaskController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Task::STATUSES)],
        ]);

        $company = $request->user();

        $query = Task::where('company_id', $company->id)
            ->with(['category', 'assignedStudent'])
            ->withCount('applications');

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('search')) {
            $query->where('title', 'like', $this->like($request->query('search')));
        }

        $tasks = $query->latest()->paginate($this->perPage($request));

        // Number of tasks in each status, for the filter tabs.
        $counts = ['all' => Task::where('company_id', $company->id)->count()];
        foreach (Task::STATUSES as $status) {
            $counts[$status] = Task::where('company_id', $company->id)->where('status', $status)->count();
        }

        return $this->success($this->paginated($tasks, fn (Task $task) => $this->row($task), [
            'counts' => $counts,
            'can_publish' => $company->canPublishTasks(),
        ]));
    }

    public function options(): JsonResponse
    {
        $categories = Category::where('is_active', true)->orderBy('name')->get(['id', 'name']);
        $skills = Skill::orderBy('name')->pluck('name');

        return $this->success([
            'categories' => $categories,
            'skills' => $skills,
        ]);
    }

    /** Publish a new task (or save it as a draft). */
    public function store(Request $request): JsonResponse
    {
        $company = $request->user();

        if (! $company->canPublishTasks()) {
            return $this->error('Your company must be approved by TaskBridge before you can publish tasks.', 403);
        }

        $data = $this->validateTask($request);

        $task = new Task();
        $task->company_id = $company->id;
        // A unique "slug" for the address of the task, e.g. "logo-design-for-a-cafe-8f3k2"
        $task->slug = Str::slug($data['title']).'-'.Str::lower(Str::random(5));
        $this->fillTask($task, $data);
        $task->save();

        $message = $task->status === 'draft' ? 'Task saved as a draft.' : 'Task published successfully.';

        return $this->success($this->details($task->fresh(['category', 'assignedStudent'])), $message, 201);
    }

    /** Edit a task. Only allowed while the task is a draft or open and nobody was accepted. */
    public function update(Request $request, int $id): JsonResponse
    {
        $task = Task::where('company_id', $request->user()->id)->findOrFail($id);

        if (! $this->canChange($task)) {
            return $this->error('This task can only be edited while it is open and no student has been accepted.', 409);
        }

        $data = $this->validateTask($request);
        $this->fillTask($task, $data);
        $task->save();

        return $this->success($this->details($task->fresh(['category', 'assignedStudent'])), 'Task updated successfully.');
    }

    /** Delete a task. Only allowed while the task is a draft or open and nobody was accepted. */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $task = Task::where('company_id', $request->user()->id)->findOrFail($id);

        if (! $this->canChange($task)) {
            return $this->error('This task can only be deleted while it is open and no student has been accepted.', 409);
        }

        // Tell the students who applied that the task was removed.
        $applications = Application::where('task_id', $task->id)->with('student')->get();
        foreach ($applications as $application) {
            $application->student?->notify(new TaskBridgeNotification(
                'task_deleted',
                'Task removed',
                'The company removed the task "'.$task->title.'" that you applied to.',
                null
            ));
        }

        $task->delete(); // its applications are deleted with it (cascade)

        return $this->success(null, 'Task deleted successfully.');
    }

    /**
     * A task can be edited or deleted only when:
     *  - it is a draft or open (no student working on it, not under review, not completed)
     *  - and no application has been accepted.
     */
    private function canChange(Task $task): bool
    {
        if (! in_array($task->status, ['draft', 'open'], true)) {
            return false;
        }

        $hasAccepted = Application::where('task_id', $task->id)->where('status', 'accepted')->exists();

        return ! $hasAccepted;
    }

    /** The same rules are used when adding and when editing a task. */
    private function validateTask(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'min:5', 'max:255'],
            'category_id' => ['required', Rule::exists('categories', 'id')->where('is_active', true)],
            'description' => ['required', 'string', 'min:30', 'max:5000'],
            'requirements' => ['required', 'string', 'min:10', 'max:5000'],
            'expected_deliverables' => ['required', 'string', 'min:10', 'max:3000'],
            'budget' => ['required', 'numeric', 'min:5', 'max:100000'],
            'deadline' => ['required', 'date', 'after:today'],
            'estimated_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'required_skills' => ['nullable', 'array', 'max:10'],
            'required_skills.*' => ['nullable', 'string', 'max:100'],
            'required_tools' => ['nullable', 'array', 'max:10'],
            'required_tools.*' => ['nullable', 'string', 'max:100'],
            'programming_languages' => ['nullable', 'array', 'max:10'],
            'programming_languages.*' => ['nullable', 'string', 'max:100'],
            'workflow_instructions' => ['nullable', 'string', 'max:5000'],
            'coding_example' => ['nullable', 'string', 'max:10000'],
            'status' => ['nullable', Rule::in(['draft', 'open'])], // empty = publish now
        ], [
            'category_id.required' => 'Please choose a category.',
            'category_id.exists' => 'Please choose a category from the list.',
            'deadline.after' => 'The deadline must be a date in the future.',
        ], [
            'expected_deliverables' => 'expected deliverables',
            'estimated_days' => 'estimated days',
            'workflow_instructions' => 'workflow instructions',
            'coding_example' => 'coding example',
        ]);
    }

    /** Copies the form values onto the task. */
    private function fillTask(Task $task, array $data): void
    {
        $task->category_id = $data['category_id'];
        $task->title = $data['title'];
        $task->description = $data['description'];
        $task->requirements = $data['requirements'];
        $task->expected_deliverables = $data['expected_deliverables'];
        $task->budget = $data['budget'];
        $task->deadline = $data['deadline'];
        $task->estimated_days = $data['estimated_days'] ?? null;
        $task->required_skills = $this->cleanList($data['required_skills'] ?? []);
        $task->required_tools = $this->cleanList($data['required_tools'] ?? []);
        $task->programming_languages = $this->cleanList($data['programming_languages'] ?? []);
        $task->workflow_instructions = $data['workflow_instructions'] ?? null;
        $task->coding_example = $data['coding_example'] ?? null;
        $task->status = $data['status'] ?? 'open';
    }

    /** Removes empty values, e.g. ['PHP', '', 'SQL'] becomes ['PHP', 'SQL']. */
    private function cleanList(array $items): array
    {
        $clean = [];
        foreach ($items as $item) {
            $item = trim((string) $item);
            if ($item !== '' && ! in_array($item, $clean, true)) {
                $clean[] = $item;
            }
        }

        return $clean;
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $task = Task::where('company_id', $request->user()->id)
            ->with(['category', 'assignedStudent', 'payment'])
            ->withCount('applications')
            ->findOrFail($id);

        return $this->success($this->details($task));
    }

    /** Short version for the list. */
    private function row(Task $task): array
    {
        return [
            'id' => $task->id,
            'title' => $task->title,
            'category' => $task->category?->name,
            'budget' => $task->budget,
            'deadline' => $task->deadline?->toDateString(),
            'status' => $task->status,
            'status_label' => Task::STATUS_LABELS[$task->status] ?? $task->status,
            'applications_count' => $task->applications_count ?? 0,
            'assigned_student' => $task->assignedStudent?->fullName(),
            'created_at' => $this->iso($task->created_at),
            'can_edit' => $this->canChange($task),
        ];
    }

    /** Full version for the details window. */
    private function details(Task $task): array
    {
        return array_merge($this->row($task), [
            'description' => $task->description,
            'requirements' => $task->requirements,
            'expected_deliverables' => $task->expected_deliverables,
            'estimated_days' => $task->estimated_days,
            'category_id' => $task->category_id,
            'required_skills' => $task->skillNames(),
            'required_tools' => $task->required_tools ?? [],
            'programming_languages' => $task->programming_languages ?? [],
            'workflow_instructions' => $task->workflow_instructions,
            'coding_example' => $task->coding_example,
            'submission_link' => $task->submission_link,
            'submission_files' => $task->submissionFiles(),
            'submission_description' => $task->submission_description,
            'revision_feedback' => $task->revision_feedback,
            'submitted_at' => $this->iso($task->submitted_at),
            'completed_at' => $this->iso($task->completed_at),
            'payment_status' => $task->payment?->status,
        ]);
    }
}
