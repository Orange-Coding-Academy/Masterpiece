<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\Task;
use App\Models\User;
use App\Support\ReportPeriod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /api/company/dashboard?date_from=2026-11-01&date_to=2026-11-30
 *
 * Reports and charts for the signed-in company, for the chosen dates.
 */
class DashboardController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $company = $request->user();
        $period = ReportPeriod::fromRequest($request);
        $from = $period->from;
        $to = $period->to;

        // ---------- Tasks ----------
        // Current numbers (right now, not limited to the dates).
        $openTasks = Task::where('company_id', $company->id)->where('status', 'open')->count();
        $inProgressTasks = Task::where('company_id', $company->id)->whereIn('status', ['in_progress', 'changes_requested'])->count();
        $underReviewTasks = Task::where('company_id', $company->id)->where('status', 'under_review')->count();

        // Numbers inside the chosen dates.
        $postedTasks = Task::where('company_id', $company->id)
            ->whereBetween('created_at', [$from, $to])
            ->whereNotIn('status', ['draft', 'cancelled'])
            ->get(['id', 'status', 'created_at']);

        // For the company a task is finished when it approved the work and paid
        // ("awaiting_admin_approval" or "completed"). The date is the payment date.
        $completedTasks = Task::where('tasks.company_id', $company->id)
            ->whereIn('tasks.status', Task::PAID_BY_COMPANY)
            ->join('payments', 'payments.task_id', '=', 'tasks.id')
            ->whereBetween('payments.received_at', [$from, $to])
            ->get(['tasks.id', 'tasks.assigned_student_id', 'tasks.budget', 'payments.received_at as completed_at']);

        // Completion rate = tasks posted in the period that are now completed.
        $postedCount = $postedTasks->count();
        $postedAndCompleted = $postedTasks->whereIn('status', Task::PAID_BY_COMPANY)->count();
        $completionRate = $postedCount > 0 ? round($postedAndCompleted / $postedCount * 100, 1) : 0;

        // ---------- Applications ----------
        $applications = Application::whereHas('task', fn ($q) => $q->where('company_id', $company->id))
            ->whereBetween('created_at', [$from, $to])
            ->get(['id', 'created_at']);

        $pendingApplications = Application::whereHas('task', fn ($q) => $q->where('company_id', $company->id))
            ->where('status', 'pending')
            ->count();

        // ---------- Money ----------
        $payments = Payment::where('company_id', $company->id)
            ->whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])
            ->whereBetween('received_at', [$from, $to])
            ->get(['gross_amount', 'received_at']);

        $totalPaid = $payments->sum('gross_amount');

        // Tasks waiting for review: the company will pay these after approving them.
        $amountToReview = Task::where('company_id', $company->id)->where('status', 'under_review')->sum('budget');

        // Tasks still being worked on: money that will be needed later.
        $amountInProgress = Task::where('company_id', $company->id)
            ->whereIn('status', ['in_progress', 'changes_requested'])
            ->sum('budget');

        // ---------- Top members ----------
        // Students who completed the most tasks for this company in the period.
        $topMembers = [];
        $grouped = $completedTasks->groupBy('assigned_student_id');
        foreach ($grouped as $studentId => $tasks) {
            $student = User::find($studentId);
            if (! $student) {
                continue;
            }
            $topMembers[] = [
                'id' => $student->id,
                'name' => $student->fullName(),
                'avatar_url' => $student->avatarUrl(),
                'university' => $student->university,
                'completed_tasks' => $tasks->count(),
                'earned' => number_format($tasks->sum('budget'), 2, '.', ''),
            ];
        }
        usort($topMembers, fn ($a, $b) => $b['completed_tasks'] <=> $a['completed_tasks']);
        $topMembers = array_slice($topMembers, 0, 5);

        // ---------- Status chart (all tasks of the company) ----------
        $statusCounts = [];
        foreach (Task::STATUS_LABELS as $status => $label) {
            $count = Task::where('company_id', $company->id)->where('status', $status)->count();
            if ($count > 0) {
                $statusCounts[] = ['status' => $status, 'label' => $label, 'count' => $count];
            }
        }

        // ---------- Charts over time ----------
        $labels = array_column($period->buckets(), 'label');
        $spending = [];
        foreach ($payments as $payment) {
            $spending[] = [$payment->received_at, $payment->gross_amount];
        }

        return $this->success([
            'period' => $period->toArray(),
            'currency' => Setting::currency(),
            'company' => [
                'name' => $company->company_name,
                'first_name' => $company->first_name,
                'can_publish' => $company->canPublishTasks(),
                'approval_status' => $company->approval_status,
            ],
            'stats' => [
                'open_tasks' => $openTasks,
                'in_progress_tasks' => $inProgressTasks,
                'under_review_tasks' => $underReviewTasks,
                'tasks_posted' => $postedCount,
                'tasks_completed' => $completedTasks->count(),
                'completion_rate' => $completionRate,
                'applications_received' => $applications->count(),
                'pending_applications' => $pendingApplications,
            ],
            'finance' => [
                'total_paid' => number_format($totalPaid, 2, '.', ''),
                'amount_to_review' => number_format($amountToReview, 2, '.', ''),
                'amount_in_progress' => number_format($amountInProgress, 2, '.', ''),
            ],
            'top_members' => $topMembers,
            'charts' => [
                'labels' => $labels,
                'tasks_posted' => $period->countPerBucket($postedTasks->pluck('created_at')),
                'tasks_completed' => $period->countPerBucket($completedTasks->pluck('completed_at')),
                'applications' => $period->countPerBucket($applications->pluck('created_at')),
                'spending' => $period->sumPerBucket($spending),
                'status' => $statusCounts,
            ],
            // Numbers for the quick action buttons.
            'quick_actions' => [
                'pending_applications' => $pendingApplications,
                'tasks_to_review' => $underReviewTasks,
                'payments_due' => $underReviewTasks,
            ],
        ]);
    }
}
