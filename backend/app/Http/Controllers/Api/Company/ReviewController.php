<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Task;
use App\Notifications\TaskBridgeNotification;
use App\Services\AiReviewService;
use App\Services\StripeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * Work that students sent for the company's tasks.
 * When a student submits, the task status is "under_review" (shown as "Under review").
 *
 *   GET  /api/company/reviews                       list (filter by status, pages)
 *   GET  /api/company/reviews/{taskId}              the task, the student's work and the AI result
 *   POST /api/company/reviews/{taskId}/analyze      ask the AI how well the work matches the requirements
 *   POST /api/company/reviews/{taskId}/changes      send the task back with the changes needed
 *   POST /api/company/reviews/{taskId}/pay          approve the work and open the Stripe payment page
 */
class ReviewController extends ApiController
{
    /** Statuses that appear on the review page. */
    private const REVIEW_STATUSES = ['under_review', 'changes_requested', 'awaiting_admin_approval', 'completed'];

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(self::REVIEW_STATUSES)],
        ]);

        $companyId = $request->user()->id;
        $status = $request->query('status', 'under_review');

        $query = Task::where('company_id', $companyId)
            ->where('status', $status)
            ->with('assignedStudent');

        if ($request->filled('search')) {
            $query->where('title', 'like', $this->like($request->query('search')));
        }

        // Newest submissions first.
        $tasks = $query->orderByDesc('submitted_at')->orderByDesc('id')->paginate($this->perPage($request));

        $counts = [];
        foreach (self::REVIEW_STATUSES as $s) {
            $counts[$s] = Task::where('company_id', $companyId)->where('status', $s)->count();
        }

        return $this->success($this->paginated($tasks, fn (Task $task) => [
            'id' => $task->id,
            'title' => $task->title,
            'budget' => $task->budget,
            'status' => $task->status,
            'status_label' => Task::STATUS_LABELS[$task->status],
            'student_name' => $task->assignedStudent?->fullName(),
            'student_avatar_url' => $task->assignedStudent?->avatarUrl(),
            'ai_score' => $task->ai_score,
            'submitted_at' => $this->iso($task->submitted_at),
        ], ['counts' => $counts]));
    }

    public function show(Request $request, int $taskId): JsonResponse
    {
        $task = $this->findTask($request, $taskId);

        return $this->success($this->details($task));
    }

    public function analyze(Request $request, int $taskId, AiReviewService $ai): JsonResponse
    {
        $task = $this->findTask($request, $taskId);

        if ($task->status !== 'under_review') {
            return $this->error('Only work that is waiting for review can be analysed.', 409);
        }

        try {
            $result = $ai->review($task);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 503);
        }

        $task->update([
            'ai_score' => $result['score'],
            'ai_review' => $result,
            'ai_reviewed_at' => now(),
        ]);

        return $this->success($this->details($task->fresh(['assignedStudent', 'category', 'payment'])), 'The AI review is ready.');
    }

    public function requestChanges(Request $request, int $taskId): JsonResponse
    {
        $data = $request->validate([
            'feedback' => ['required', 'string', 'min:10', 'max:3000'],
        ], [
            'feedback.required' => 'Please write the changes you want the student to make.',
            'feedback.min' => 'Please describe the changes in a bit more detail (at least 10 characters).',
        ]);

        $task = $this->findTask($request, $taskId);

        if ($task->status !== 'under_review') {
            return $this->error('Only work that is waiting for review can be sent back.', 409);
        }

        $task->update([
            'status' => 'changes_requested',
            'revision_feedback' => $data['feedback'],
            // The old AI result is about the old version of the work.
            'ai_score' => null,
            'ai_review' => null,
            'ai_reviewed_at' => null,
        ]);

        $task->assignedStudent?->notify(new TaskBridgeNotification(
            'changes_requested',
            'Changes requested',
            "The company asked for changes on \"{$task->title}\": {$data['feedback']}",
            '/member/tasks/'.$task->id
        ));

        return $this->success($this->details($task->fresh(['assignedStudent', 'category', 'payment'])), 'The task was sent back to the student with your notes.');
    }

    public function pay(Request $request, int $taskId, StripeService $stripe): JsonResponse
    {
        $task = $this->findTask($request, $taskId);

        if ($task->status !== 'under_review') {
            return $this->error('Only work that is waiting for review can be approved and paid.', 409);
        }

        $frontend = config('taskbridge.frontend_url');
        // Stripe replaces {CHECKOUT_SESSION_ID} with the real session id.
        $successUrl = $frontend.'/company/payments/result?session_id={CHECKOUT_SESSION_ID}';
        $cancelUrl = $frontend.'/company/reviews/'.$task->id.'?payment=cancelled';

        try {
            $checkout = $stripe->createCheckout($task, $successUrl, $cancelUrl);
        } catch (RuntimeException $e) {
            return $this->error($e->getMessage(), 503);
        }

        return $this->success(['checkout_url' => $checkout['url']], 'Redirecting to the Stripe payment page.');
    }

    /** Finds one of the company's tasks that has a student working on it. */
    private function findTask(Request $request, int $taskId): Task
    {
        return Task::where('company_id', $request->user()->id)
            ->whereNotNull('assigned_student_id')
            ->with(['assignedStudent', 'category', 'payment'])
            ->findOrFail($taskId);
    }

    private function details(Task $task): array
    {
        $student = $task->assignedStudent;

        return [
            'id' => $task->id,
            'title' => $task->title,
            'category' => $task->category?->name,
            'budget' => $task->budget,
            'deadline' => $task->deadline?->toDateString(),
            'status' => $task->status,
            'status_label' => Task::STATUS_LABELS[$task->status] ?? $task->status,
            'description' => $task->description,
            'requirements' => $task->requirements,
            'expected_deliverables' => $task->expected_deliverables,
            'required_skills' => $task->skillNames(),
            'required_tools' => $task->required_tools ?? [],
            'programming_languages' => $task->programming_languages ?? [],
            'submission' => $task->submission_description,
            'submission_link' => $task->submission_link,
            'submission_files' => $task->submissionFiles(),
            'submitted_at' => $this->iso($task->submitted_at),
            'revision_feedback' => $task->revision_feedback,
            'completed_at' => $this->iso($task->completed_at),
            'ai' => $task->ai_review ? array_merge($task->ai_review, ['reviewed_at' => $this->iso($task->ai_reviewed_at)]) : null,
            'can_review' => $task->status === 'under_review',
            'payment' => $task->payment ? [
                'status' => $task->payment->status,
                'amount' => $task->payment->gross_amount,
                'received_at' => $this->iso($task->payment->received_at),
            ] : null,
            'student' => [
                'id' => $student?->id,
                'name' => $student?->fullName(),
                'email' => $student?->email,
                'avatar_url' => $student?->avatarUrl(),
                'university' => $student?->university,
            ],
        ];
    }
}
