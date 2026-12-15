<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Task;
use App\Services\TaskPlanService;
use App\Support\TaskPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

/**
 * The student's own tasks ("My tasks").
 *
 *   GET  /api/member/tasks              active tasks (in progress, changes requested, under review)
 *   GET  /api/member/tasks/{id}         one task with everything about it
 *   POST /api/member/tasks/{id}/plan    the AI makes a plan for solving the task
 *   POST /api/member/tasks/{id}/submit  send the work (SubmissionController)
 */
class TaskController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $student = $request->user();

        $statuses = Task::ACTIVE_FOR_STUDENT;
        if ($request->query('status') && in_array($request->query('status'), $statuses, true)) {
            $statuses = [$request->query('status')];
        }

        // Changes requested first (they need attention), then the closest deadline.
        $tasks = Task::with(['company', 'category'])
            ->where('assigned_student_id', $student->id)
            ->whereIn('status', $statuses)
            ->orderByRaw("case when status = 'changes_requested' then 0 when status = 'in_progress' then 1 else 2 end")
            ->orderBy('deadline')
            ->paginate($this->perPage($request, 9));

        $counts = Task::where('assigned_student_id', $student->id)
            ->whereIn('status', Task::ACTIVE_FOR_STUDENT)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return $this->success($this->paginated($tasks, fn (Task $task) => array_merge(
            TaskPresenter::card($task),
            TaskPresenter::timeLeft($task),
            [
                'revision_feedback' => $task->status === 'changes_requested' ? $task->revision_feedback : null,
                'can_send' => in_array($task->status, ['in_progress', 'changes_requested'], true),
            ]
        ), [
            'counts' => [
                'all' => (int) $counts->sum(),
                'in_progress' => (int) ($counts['in_progress'] ?? 0),
                'changes_requested' => (int) ($counts['changes_requested'] ?? 0),
                'under_review' => (int) ($counts['under_review'] ?? 0),
            ],
        ]));
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $task = $this->findMyTask($request, $id);

        return $this->success($this->details($task));
    }

    public function plan(Request $request, int $id, TaskPlanService $planner): JsonResponse
    {
        $task = $this->findMyTask($request, $id);

        try {
            $planner->makePlan($task);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 503);
        }

        return $this->success($this->details($task->fresh(['company', 'category'])), 'Your plan is ready.');
    }

    /** A task given to this student (any status after it was accepted). */
    private function findMyTask(Request $request, int $id): Task
    {
        return Task::with(['company', 'category'])
            ->where('assigned_student_id', $request->user()->id)
            ->findOrFail($id);
    }

    private function details(Task $task): array
    {
        return array_merge(TaskPresenter::details($task), TaskPresenter::timeLeft($task), [
            'revision_feedback' => $task->revision_feedback,
            'submission_description' => $task->submission_description,
            'submission_link' => $task->submission_link,
            'submission_files' => $task->submissionFiles(),
            'submitted_at' => $this->iso($task->submitted_at),
            'completed_at' => $this->iso($task->completed_at),
            'plan' => $task->student_plan,
            'can_send' => in_array($task->status, ['in_progress', 'changes_requested'], true),
        ]);
    }
}
