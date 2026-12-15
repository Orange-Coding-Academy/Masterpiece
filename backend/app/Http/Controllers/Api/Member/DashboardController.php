<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Payment;
use App\Models\Task;
use App\Services\CommissionCalculator;
use App\Services\PortfolioService;
use App\Services\TaskMatchService;
use App\Support\TaskPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /api/member/dashboard
 * Everything the student sees on the dashboard: active tasks, progress, applications,
 * the next deadline, money, 3 matching tasks and the portfolio.
 */
class DashboardController extends ApiController
{
    public function index(Request $request, TaskMatchService $matcher, PortfolioService $portfolios, CommissionCalculator $commission): JsonResponse
    {
        $student = $request->user();

        // ---- Tasks ----
        $myTasks = Task::where('assigned_student_id', $student->id)->where('status', '!=', 'cancelled')->get();
        $activeTasks = $myTasks->whereIn('status', Task::ACTIVE_FOR_STUDENT);
        $finishedTasks = $myTasks->whereIn('status', Task::PAID_BY_COMPANY);

        // Completion: finished tasks out of all the tasks the student got.
        $completionRate = $myTasks->count() > 0 ? (int) round($finishedTasks->count() / $myTasks->count() * 100) : 0;

        // ---- Next deadline (the active task that ends first) ----
        $nextTask = Task::with(['company', 'category'])
            ->where('assigned_student_id', $student->id)
            ->whereIn('status', ['in_progress', 'changes_requested'])
            ->orderBy('deadline')
            ->first();

        $nextDeadline = null;
        if ($nextTask) {
            $nextDeadline = array_merge(TaskPresenter::card($nextTask), TaskPresenter::timeLeft($nextTask));
        }

        // The first task the company sent back: the most important thing to do.
        $changesTask = $myTasks->where('status', 'changes_requested')->sortBy('deadline')->first();

        // ---- Applications by status ----
        $applicationCounts = Application::where('student_id', $student->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        // ---- Money ----
        $totalEarned = Payment::where('student_id', $student->id)->where('status', Payment::STATUS_PAID)->sum('student_amount');
        $waitingAdmin = Payment::where('student_id', $student->id)->where('status', Payment::STATUS_RECEIVED)->sum('student_amount');

        // Work under review: what the student will get if the company approves it.
        $underReview = 0;
        foreach ($myTasks->where('status', 'under_review') as $task) {
            try {
                $underReview += (float) $commission->calculate($task->budget)['student_amount'];
            } catch (\RuntimeException) {
                $underReview += (float) $task->budget;
            }
        }

        // ---- 3 matching tasks ----
        $recommendations = [];
        foreach ($matcher->recommend($student, 3) as $item) {
            $recommendations[] = array_merge(TaskPresenter::card($item['task']), [
                'match' => $item['match'],
                'reason' => $item['reason'],
                'source' => $item['source'],
            ]);
        }

        return $this->success([
            'student' => [
                'first_name' => $student->first_name,
                'name' => $student->fullName(),
                'avatar_url' => $student->avatarUrl(),
                'payout_connected' => (bool) $student->stripe_account_id,
            ],
            'tasks' => [
                'active' => $activeTasks->count(),
                'in_progress' => $myTasks->where('status', 'in_progress')->count(),
                'changes_requested' => $myTasks->where('status', 'changes_requested')->count(),
                'under_review' => $myTasks->where('status', 'under_review')->count(),
                'waiting_payment' => $myTasks->where('status', 'awaiting_admin_approval')->count(),
                'completed' => $myTasks->where('status', 'completed')->count(),
                'finished' => $finishedTasks->count(),
                'total' => $myTasks->count(),
                'completion_rate' => $completionRate,
            ],
            'applications' => [
                'total' => (int) $applicationCounts->sum(),
                'pending' => (int) ($applicationCounts['pending'] ?? 0),
                'accepted' => (int) ($applicationCounts['accepted'] ?? 0),
                'rejected' => (int) ($applicationCounts['rejected'] ?? 0),
            ],
            'next_deadline' => $nextDeadline,
            'changes_task' => $changesTask ? ['id' => $changesTask->id, 'title' => $changesTask->title] : null,
            'money' => [
                'total_earned' => number_format((float) $totalEarned, 2, '.', ''),
                'waiting_admin' => number_format((float) $waitingAdmin, 2, '.', ''),
                'under_review' => number_format($underReview, 2, '.', ''),
            ],
            'recommendations' => $recommendations,
            'portfolio' => $portfolios->toArray($student),
        ]);
    }
}
