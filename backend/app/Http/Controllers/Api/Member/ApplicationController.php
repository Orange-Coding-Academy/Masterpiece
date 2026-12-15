<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Task;
use App\Notifications\TaskBridgeNotification;
use App\Services\PortfolioService;
use App\Support\TaskPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The student's applications ("My applications").
 *
 *   GET    /api/member/apply/{taskId}         the apply form: task + the student's saved info + portfolio
 *   POST   /api/member/applications           send an application
 *   GET    /api/member/applications           all my applications (filter: status)
 *   GET    /api/member/applications/{id}      one application
 *   PUT    /api/member/applications/{id}      edit (only while pending) -> the company is notified
 *   DELETE /api/member/applications/{id}      delete (only while pending) -> the company is notified
 */
class ApplicationController extends ApiController
{
    public function form(Request $request, int $taskId, PortfolioService $portfolios): JsonResponse
    {
        $student = $request->user();
        $task = Task::with(['company', 'category'])->where('status', 'open')->findOrFail($taskId);

        $existing = Application::where('task_id', $task->id)->where('student_id', $student->id)->first();

        return $this->success([
            'task' => TaskPresenter::details($task),
            'student' => TaskPresenter::student($student),
            'portfolio' => $portfolios->toArray($student),
            'already_applied' => (bool) $existing,
            'application_id' => $existing?->id,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $student = $request->user();
        $data = $this->validateForm($request, true);

        $task = Task::where('status', 'open')->find($data['task_id']);
        if (! $task) {
            return $this->error('This task is not open for applications anymore.', 409);
        }
        if ($task->deadline && $task->deadline->isPast() && ! $task->deadline->isToday()) {
            return $this->error('The deadline of this task has passed.', 409);
        }
        if (Application::where('task_id', $task->id)->where('student_id', $student->id)->exists()) {
            return $this->error('You already applied to this task. You can edit your application from "My applications".', 409);
        }

        $application = Application::create([
            'task_id' => $task->id,
            'student_id' => $student->id,
            'cover_letter' => $data['cover_letter'],
            'proposed_solution' => $data['proposed_solution'],
            'extra_links' => $this->cleanLinks($data['extra_links'] ?? []),
            'status' => 'pending',
        ]);

        $task->company?->notify(new TaskBridgeNotification(
            'new_application',
            'New application',
            $student->fullName().' applied for "'.$task->title.'".',
            '/company/applications'
        ));

        return $this->success($this->row($application->load('task.company', 'task.category')), 'Your application was sent to the company.', 201);
    }

    public function index(Request $request): JsonResponse
    {
        $student = $request->user();
        $status = $request->query('status');

        $query = Application::with(['task.company', 'task.category'])->where('student_id', $student->id);
        if (in_array($status, ['pending', 'accepted', 'rejected'], true)) {
            $query->where('status', $status);
        }

        $applications = $query->latest()->paginate($this->perPage($request, 8));

        $counts = Application::where('student_id', $student->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return $this->success($this->paginated($applications, fn (Application $a) => $this->row($a), [
            'counts' => [
                'all' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'accepted' => (int) ($counts['accepted'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
            ],
        ]));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        return $this->success($this->row($this->findMine($request, $id)));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $application = $this->findMine($request, $id);

        if ($application->status !== 'pending') {
            return $this->error('You can only edit an application while it is pending.', 409);
        }

        $data = $this->validateForm($request, false);

        $application->update([
            'cover_letter' => $data['cover_letter'],
            'proposed_solution' => $data['proposed_solution'],
            'extra_links' => $this->cleanLinks($data['extra_links'] ?? []),
        ]);

        // Tell the company right away that the application changed.
        $application->task->company?->notify(new TaskBridgeNotification(
            'application_updated',
            'Application updated',
            $request->user()->fullName().' edited the application for "'.$application->task->title.'".',
            '/company/applications'
        ));

        return $this->success($this->row($application->fresh(['task.company', 'task.category'])), 'Your application was updated and the company was notified.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $application = $this->findMine($request, $id);

        if ($application->status !== 'pending') {
            return $this->error('You can only delete an application while it is pending.', 409);
        }

        $task = $application->task;
        $application->delete();

        $task->company?->notify(new TaskBridgeNotification(
            'application_withdrawn',
            'Application withdrawn',
            $request->user()->fullName().' withdrew the application for "'.$task->title.'".',
            '/company/applications'
        ));

        return $this->success(null, 'Your application was deleted.');
    }

    private function findMine(Request $request, int $id): Application
    {
        return Application::with(['task.company', 'task.category'])
            ->where('student_id', $request->user()->id)
            ->findOrFail($id);
    }

    private function validateForm(Request $request, bool $isNew): array
    {
        $rules = [
            'cover_letter' => ['required', 'string', 'min:30', 'max:3000'],
            'proposed_solution' => ['required', 'string', 'min:30', 'max:5000'],
            'extra_links' => ['nullable', 'array', 'max:5'],
            'extra_links.*' => ['nullable', 'url:http,https', 'max:500'],
        ];
        if ($isNew) {
            $rules['task_id'] = ['required', 'integer'];
        }

        return $request->validate($rules, [
            'extra_links.*.url' => 'Each link must be a full address that starts with https://',
        ], [
            'cover_letter' => 'cover letter',
            'proposed_solution' => 'how you will solve the task',
        ]);
    }

    /** Removes empty links. */
    private function cleanLinks(array $links): array
    {
        return array_values(array_filter(array_map('trim', array_map('strval', $links))));
    }

    private function row(Application $application): array
    {
        $task = $application->task;

        return [
            'id' => $application->id,
            'status' => $application->status,
            'cover_letter' => $application->cover_letter,
            'proposed_solution' => $application->proposed_solution,
            'extra_links' => $application->extra_links ?? [],
            'company_feedback' => $application->company_feedback,
            'can_edit' => $application->status === 'pending',
            'created_at' => $this->iso($application->created_at),
            'updated_at' => $this->iso($application->updated_at),
            'task' => $task ? TaskPresenter::card($task) : null,
        ];
    }
}
