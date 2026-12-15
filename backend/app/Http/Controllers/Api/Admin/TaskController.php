<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Category;
use App\Models\Skill;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Read-only monitoring of all tasks published by companies.
 */
class TaskController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Task::STATUSES)],
            'company_id' => ['nullable', 'integer'],
            'category_id' => ['nullable', 'integer'],
            'budget_min' => ['nullable', 'numeric', 'min:0'],
            'budget_max' => ['nullable', 'numeric', 'min:0'],
            'deadline_from' => ['nullable', 'date'],
            'deadline_to' => ['nullable', 'date'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'budget_high', 'budget_low', 'deadline'])],
        ]);

        $query = Task::with([
            'company:id,name,company_name',
            'category:id,name',
            'assignedStudent:id,first_name,last_name,name',
        ])->withCount('applications');

        if ($search = $request->query('search')) {
            $query->where('title', 'like', $this->like($search));
        }
        foreach (['company_id', 'category_id', 'status'] as $field) {
            if ($value = $request->query($field)) {
                $query->where($field, $value);
            }
        }
        if ($request->filled('budget_min')) {
            $query->where('budget', '>=', $request->query('budget_min'));
        }
        if ($request->filled('budget_max')) {
            $query->where('budget', '<=', $request->query('budget_max'));
        }
        if ($from = $request->query('deadline_from')) {
            $query->whereDate('deadline', '>=', $from);
        }
        if ($to = $request->query('deadline_to')) {
            $query->whereDate('deadline', '<=', $to);
        }

        match ($request->query('sort', 'newest')) {
            'oldest' => $query->oldest()->orderBy('id'),
            'budget_high' => $query->orderByDesc('budget'),
            'budget_low' => $query->orderBy('budget'),
            'deadline' => $query->orderByRaw('deadline IS NULL')->orderBy('deadline'),
            default => $query->latest()->orderByDesc('id'),
        };

        $page = $query->paginate($this->perPage($request))->withQueryString();

        $statusCounts = Task::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return $this->success($this->paginated($page, fn (Task $t) => $this->row($t), [
            'stats' => [
                'total' => (int) $statusCounts->sum(),
                'open' => (int) ($statusCounts['open'] ?? 0),
                'in_progress' => (int) ($statusCounts['in_progress'] ?? 0),
                'under_review' => (int) ($statusCounts['under_review'] ?? 0),
                'completed' => (int) ($statusCounts['completed'] ?? 0),
                'awaiting_admin_approval' => (int) ($statusCounts['awaiting_admin_approval'] ?? 0),
            ],
            'filters' => [
                'statuses' => Task::STATUSES,
                'companies' => User::companies()->whereHas('tasks')->orderBy('company_name')->get(['id', 'company_name', 'name'])
                    ->map(fn ($c) => ['id' => $c->id, 'name' => $c->company_name ?: $c->name]),
                'categories' => Category::orderBy('name')->get(['id', 'name']),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $task = Task::with(['company', 'category', 'assignedStudent', 'payment'])->withCount('applications')->findOrFail($id);
        $catalogue = Skill::query()->get(['id', 'name'])->keyBy('id');

        return $this->success(array_merge($this->row($task), [
            'slug' => $task->slug,
            'description' => $task->description,
            'requirements' => $task->requirements,
            'expected_deliverables' => $task->expected_deliverables,
            'estimated_days' => $task->estimated_days,
            // Skill IDs are resolved to names — the admin never sees raw JSON.
            'required_skills' => Skill::resolve($task->required_skills, $catalogue),
            'required_tools' => $this->plainList($task->required_tools),
            'programming_languages' => $this->plainList($task->programming_languages),
            'workflow_instructions' => $task->workflow_instructions,
            'coding_example' => $task->coding_example,
            'submission_description' => $task->submission_description,
            'submission_link' => $task->submission_link,
            'submission_files' => $task->submissionFiles(),
            'revision_feedback' => $task->revision_feedback,
            'company' => $task->company ? [
                'id' => $task->company->id,
                'name' => $task->company->company_name ?: $task->company->name,
                'industry' => $task->company->company_industry,
                'email' => $task->company->email,
                'logo_url' => $task->company->logoUrl(),
            ] : null,
            'student' => $task->assignedStudent ? [
                'id' => $task->assignedStudent->id,
                'name' => $task->assignedStudent->fullName(),
                'email' => $task->assignedStudent->email,
                'university' => $task->assignedStudent->university,
            ] : null,
            'payment' => $task->payment ? [
                'id' => $task->payment->id,
                'status' => $task->payment->status,
                'gross_amount' => $task->payment->gross_amount,
                'student_amount' => $task->payment->student_amount,
            ] : null,
        ]));
    }

    private function row(Task $t): array
    {
        return [
            'id' => $t->id,
            'title' => $t->title,
            'company_id' => $t->company_id,
            'company_name' => $t->company ? ($t->company->company_name ?: $t->company->name) : null,
            'category' => $t->category?->name,
            'budget' => $t->budget,
            'applications_count' => $t->applications_count ?? 0,
            'assigned_student' => $t->assignedStudent?->fullName(),
            'status' => $t->status,
            'deadline' => $t->deadline?->toDateString(),
            'created_at' => $this->iso($t->created_at),
        ];
    }

    /** JSON list of tools/languages → array of readable strings. */
    private function plainList($values): array
    {
        return collect((array) $values)
            ->map(fn ($v) => is_array($v) ? ($v['name'] ?? null) : $v)
            ->filter(fn ($v) => is_scalar($v) && trim((string) $v) !== '')
            ->map(fn ($v) => (string) $v)
            ->values()
            ->all();
    }
}
