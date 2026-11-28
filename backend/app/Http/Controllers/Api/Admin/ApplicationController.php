<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Read-only monitoring of student applications. Accepting / rejecting is the
 * company's decision, so the admin cannot change application status here.
 */
class ApplicationController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Application::STATUSES)],
            'company_id' => ['nullable', 'integer'],
            'task_id' => ['nullable', 'integer'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest'])],
        ]);

        $query = Application::with([
            'student:id,first_name,last_name,name,email,avatar',
            'task:id,title,company_id',
            'task.company:id,name,company_name',
        ]);

        if ($search = $request->query('search')) {
            $like = $this->like($search);
            $query->where(function ($q) use ($like) {
                $q->whereHas('student', fn ($s) => $s->where('name', 'like', $like)
                    ->orWhere('first_name', 'like', $like)->orWhere('last_name', 'like', $like))
                    ->orWhereHas('task', fn ($t) => $t->where('title', 'like', $like));
            });
        }
        if ($companyId = $request->query('company_id')) {
            // The company is reached through the related task.
            $query->whereHas('task', fn ($t) => $t->where('company_id', $companyId));
        }
        if ($taskId = $request->query('task_id')) {
            $query->where('task_id', $taskId);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($from = $request->query('date_from')) {
            $query->whereDate('created_at', '>=', $from);
        }
        if ($to = $request->query('date_to')) {
            $query->whereDate('created_at', '<=', $to);
        }

        $request->query('sort') === 'oldest' ? $query->oldest()->orderBy('id') : $query->latest()->orderByDesc('id');

        $page = $query->paginate($this->perPage($request))->withQueryString();
        $counts = Application::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return $this->success($this->paginated($page, fn (Application $a) => $this->row($a), [
            'stats' => [
                'total' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'accepted' => (int) ($counts['accepted'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
            ],
            'filters' => [
                'statuses' => Application::STATUSES,
                'companies' => User::companies()->whereHas('tasks.applications')->orderBy('company_name')->get(['id', 'company_name', 'name'])
                    ->map(fn ($c) => ['id' => $c->id, 'name' => $c->company_name ?: $c->name]),
                'tasks' => Task::whereHas('applications')
                    ->when($request->query('company_id'), fn ($q, $id) => $q->where('company_id', $id))
                    ->orderBy('title')->get(['id', 'title']),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $application = Application::with(['student', 'task.company', 'task.category'])->findOrFail($id);
        $task = $application->task;
        $student = $application->student;

        return $this->success(array_merge($this->row($application), [
            'cover_letter' => $application->cover_letter,
            'proposed_solution' => $application->proposed_solution,
            'company_feedback' => $application->company_feedback,
            'updated_at' => $this->iso($application->updated_at),
            'student' => $student ? [
                'id' => $student->id,
                'name' => $student->fullName(),
                'email' => $student->email,
                'phone' => $student->phone,
                'university' => $student->university,
                'major' => $student->major,
                'avatar_url' => $student->avatarUrl(),
            ] : null,
            'task' => $task ? [
                'id' => $task->id,
                'title' => $task->title,
                'status' => $task->status,
                'budget' => $task->budget,
                'deadline' => $task->deadline?->toDateString(),
                'category' => $task->category?->name,
            ] : null,
            'company' => $task?->company ? [
                'id' => $task->company->id,
                'name' => $task->company->company_name ?: $task->company->name,
                'industry' => $task->company->company_industry,
                'email' => $task->company->email,
            ] : null,
        ]));
    }

    private function row(Application $a): array
    {
        return [
            'id' => $a->id,
            'student_name' => $a->student?->fullName(),
            'student_email' => $a->student?->email,
            'student_avatar_url' => $a->student?->avatarUrl(),
            'task_id' => $a->task_id,
            'task_title' => $a->task?->title,
            'company_name' => $a->task?->company ? ($a->task->company->company_name ?: $a->task->company->name) : null,
            'status' => $a->status,
            'created_at' => $this->iso($a->created_at),
        ];
    }
}
