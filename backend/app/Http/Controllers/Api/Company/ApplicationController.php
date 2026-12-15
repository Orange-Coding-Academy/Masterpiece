<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Task;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Applications that students sent to the company's tasks.
 *
 *   GET  /api/company/applications              list (filter by status, search, pages)
 *   GET  /api/company/applications/{id}         full details
 *   POST /api/company/applications/{id}/accept  choose this student for the task
 *   POST /api/company/applications/{id}/reject  refuse the application
 */
class ApplicationController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(Application::STATUSES)],
        ]);

        $companyId = $request->user()->id;

        $query = Application::with(['student', 'task'])
            ->whereHas('task', fn ($q) => $q->where('company_id', $companyId));

        if ($request->filled('status')) {
            $query->where('status', $request->query('status'));
        }

        // Applications of one task only (link from the task details).
        if ($request->filled('task_id')) {
            $query->where('task_id', (int) $request->query('task_id'));
        }

        if ($request->filled('search')) {
            $search = $this->like($request->query('search'));
            $query->where(function ($q) use ($search) {
                $q->whereHas('student', fn ($s) => $s->where('first_name', 'like', $search)->orWhere('last_name', 'like', $search))
                    ->orWhereHas('task', fn ($t) => $t->where('title', 'like', $search));
            });
        }

        $applications = $query->latest()->paginate($this->perPage($request, 9));

        // Number of applications in each status, for the filter tabs.
        $base = Application::whereHas('task', fn ($q) => $q->where('company_id', $companyId));
        $counts = [
            'all' => (clone $base)->count(),
            'pending' => (clone $base)->where('status', 'pending')->count(),
            'accepted' => (clone $base)->where('status', 'accepted')->count(),
            'rejected' => (clone $base)->where('status', 'rejected')->count(),
        ];

        return $this->success($this->paginated($applications, fn (Application $a) => $this->row($a), [
            'counts' => $counts,
        ]));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $application = $this->findForCompany($request, $id);

        return $this->success($this->details($application));
    }

    public function accept(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);

        $application = $this->findForCompany($request, $id);
        $task = $application->task;

        if ($application->status !== 'pending') {
            return $this->error('This application has already been answered.', 409);
        }
        if ($task->status !== 'open') {
            return $this->error('A student is already working on this task.', 409);
        }

        DB::transaction(function () use ($application, $task, $data) {
            // 1. Accept this application.
            $application->update([
                'status' => 'accepted',
                'company_feedback' => $data['feedback'] ?? null,
            ]);

            // 2. Give the task to the student.
            $task->update([
                'status' => 'in_progress',
                'assigned_student_id' => $application->student_id,
            ]);

            // 3. The other students who applied to the same task are refused.
            $others = Application::where('task_id', $task->id)
                ->where('id', '!=', $application->id)
                ->where('status', 'pending')
                ->get();

            foreach ($others as $other) {
                $other->update([
                    'status' => 'rejected',
                    'company_feedback' => 'Another applicant was selected for this task.',
                ]);
                $other->student?->notify(new TaskBridgeNotification(
                    'application_rejected',
                    'Application not selected',
                    "Another student was selected for \"{$task->title}\".",
                    '/member/applications'
                ));
            }
        });

        $application->student?->notify(new TaskBridgeNotification(
            'application_accepted',
            'Application accepted',
            "{$task->company?->company_name} accepted your application for \"{$task->title}\". You can start working.",
            '/member/tasks/'.$task->id
        ));

        return $this->success($this->details($application->fresh(['student', 'task'])), 'Application accepted. The student can start working on the task.');
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'feedback' => ['nullable', 'string', 'max:2000'],
        ]);

        $application = $this->findForCompany($request, $id);

        if ($application->status !== 'pending') {
            return $this->error('This application has already been answered.', 409);
        }

        $application->update([
            'status' => 'rejected',
            'company_feedback' => $data['feedback'] ?? null,
        ]);

        $application->student?->notify(new TaskBridgeNotification(
            'application_rejected',
            'Application not accepted',
            "Your application for \"{$application->task->title}\" was not accepted.",
            '/member/applications'
        ));

        return $this->success($this->details($application->fresh(['student', 'task'])), 'Application rejected.');
    }

    /** Finds an application only if it belongs to one of the company's tasks. */
    private function findForCompany(Request $request, int $id): Application
    {
        return Application::with(['student', 'task'])
            ->whereHas('task', fn ($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);
    }

    private function row(Application $application): array
    {
        return [
            'id' => $application->id,
            'status' => $application->status,
            'student_name' => $application->student?->fullName(),
            'student_avatar_url' => $application->student?->avatarUrl(),
            'student_university' => $application->student?->university,
            'task_id' => $application->task_id,
            'task_title' => $application->task?->title,
            'task_budget' => $application->task?->budget,
            'cover_letter_preview' => Str::limit((string) $application->cover_letter, 140),
            'created_at' => $this->iso($application->created_at),
        ];
    }

    private function details(Application $application): array
    {
        $student = $application->student;
        $task = $application->task;

        return [
            'id' => $application->id,
            'status' => $application->status,
            'cover_letter' => $application->cover_letter,
            'proposed_solution' => $application->proposed_solution,
            'company_feedback' => $application->company_feedback,
            'created_at' => $this->iso($application->created_at),
            'can_answer' => $application->status === 'pending' && $task?->status === 'open',
            'student' => [
                'id' => $student?->id,
                'name' => $student?->fullName(),
                'email' => $student?->email,
                'phone' => $student?->phone,
                'avatar_url' => $student?->avatarUrl(),
                'university' => $student?->university,
                'major' => $student?->major,
                'graduation_year' => $student?->graduation_year,
                'bio' => $student?->bio,
                'completed_tasks' => $student ? $student->assignedTasks()->whereIn('status', \App\Models\Task::PAID_BY_COMPANY)->count() : 0,
            ],
            'task' => [
                'id' => $task?->id,
                'title' => $task?->title,
                'budget' => $task?->budget,
                'deadline' => $task?->deadline?->toDateString(),
                'status' => $task?->status,
                'status_label' => Task::STATUS_LABELS[$task?->status] ?? $task?->status,
            ],
        ];
    }
}
