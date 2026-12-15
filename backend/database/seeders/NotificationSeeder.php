<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Payment;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskBridgeNotification;
use Illuminate\Database\Seeder;

/**
 * Sample notifications built from the real data:
 *  - companies: new applications and work waiting for review
 *  - students: accepted applications, changes requested and payments
 * Users that already have notifications are skipped.
 */
class NotificationSeeder extends Seeder
{
    public function run(): void
    {
        $companies = User::where('role', 'company')->get();

        foreach ($companies as $company) {
            if ($company->notifications()->exists()) {
                continue;
            }

            // Latest applications that are still waiting for an answer.
            $applications = Application::with(['student', 'task'])
                ->where('status', 'pending')
                ->whereHas('task', fn ($q) => $q->where('company_id', $company->id))
                ->latest()
                ->take(3)
                ->get();

            foreach ($applications as $application) {
                $company->notify(new TaskBridgeNotification(
                    'new_application',
                    'New application',
                    $application->student?->fullName().' applied for "'.$application->task?->title.'".',
                    '/company/applications?view='.$application->id
                ));
            }

            // Work sent by students that the company has to review and pay.
            $submitted = Task::where('company_id', $company->id)->where('status', 'under_review')->take(3)->get();

            foreach ($submitted as $task) {
                $company->notify(new TaskBridgeNotification(
                    'task_submitted',
                    'Task ready for review',
                    'The student submitted the work for "'.$task->title.'". Review it and pay when you are happy.',
                    '/company/reviews/'.$task->id
                ));
            }

            if ($company->approval_status === 'approved') {
                $company->notify(new TaskBridgeNotification(
                    'company_approved',
                    'Your company is approved',
                    'You can now publish tasks on TaskBridge.',
                    '/company/tasks?action=create'
                ));
                // The approval message is an old one, so mark it as read.
                $company->notifications()->where('data', 'like', '%company_approved%')->update(['read_at' => now()]);
            }
        }
    
        $this->studentNotifications();
    }

    private function studentNotifications(): void
    {
        $students = User::where('role', 'member')->get();

        foreach ($students as $student) {
            if ($student->notifications()->exists()) {
                continue;
            }

            // Every message gets the date of the thing that happened, so the list is in the right order.
            $send = function (string $type, string $title, string $message, string $link, $when) use ($student) {
                $student->notify(new TaskBridgeNotification($type, $title, $message, $link));
                $student->notifications()->latest('created_at')->first()?->forceFill(['created_at' => $when, 'updated_at' => $when])->save();
            };

            // Applications the company did not choose.
            $rejected = Application::with('task.company')->where('student_id', $student->id)->where('status', 'rejected')->get();
            foreach ($rejected as $application) {
                if (! $application->task) {
                    continue;
                }
                $send(
                    'application_rejected',
                    'Application not selected',
                    $application->task->company?->company_name.' chose another student for "'.$application->task->title.'".',
                    '/member/applications',
                    $application->created_at->copy()->addDay()->min(now()->subHour())
                );
            }

            // The tasks the student got.
            $tasks = Task::with('company')->where('assigned_student_id', $student->id)->get();
            foreach ($tasks as $task) {
                $application = Application::where('task_id', $task->id)->where('student_id', $student->id)->first();
                $payment = Payment::where('task_id', $task->id)->first();

                $send(
                    'application_accepted',
                    'Application accepted',
                    $task->company?->company_name.' accepted your application for "'.$task->title.'". You can start working.',
                    '/member/tasks/'.$task->id,
                    ($application?->created_at ?? $task->created_at)->copy()->addHours(4)
                );

                if ($task->status === 'changes_requested') {
                    $send(
                        'changes_requested',
                        'Changes requested',
                        'The company asked for changes on "'.$task->title.'". Read their notes and send your work again.',
                        '/member/tasks/'.$task->id,
                        ($task->submitted_at ?? now()->subDay())->copy()->addHours(2)->min(now()->subMinutes(30))
                    );
                }
                if (in_array($task->status, ['awaiting_admin_approval', 'completed'], true) && $payment?->received_at) {
                    $send(
                        'task_approved',
                        'Work approved and paid by the company',
                        'The company approved your work on "'.$task->title.'". You will get the money after the admin sends it.',
                        '/member/profile#payments',
                        $payment->received_at
                    );
                }
                if ($task->status === 'completed' && $payment?->paid_at) {
                    $send(
                        'payout_sent',
                        'You got paid',
                        'TaskBridge sent you the money for "'.$task->title.'". The task was added to your portfolio.',
                        '/member/profile#payments',
                        $payment->paid_at
                    );
                }
            }

            // Messages older than 3 days are already read.
            $student->notifications()->where('created_at', '<', now()->subDays(3))->update(['read_at' => now()]);
        }
    }
}
