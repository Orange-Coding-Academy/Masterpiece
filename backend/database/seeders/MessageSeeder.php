<?php

namespace Database\Seeders;

use App\Models\Conversation;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Sample conversations built from the real data:
 *  - companies asking the admin for a new category
 *  - students asking a company about an open task
 *  - companies writing to a student who worked on their task
 *  - a student asking the admin for help
 * Skipped when conversations already exist.
 */
class MessageSeeder extends Seeder
{
    public function run(): void
    {
        if (Conversation::query()->exists()) {
            return;
        }

        $admin = User::where('role', 'admin')->first();
        $companies = User::where('role', 'company')->where('approval_status', 'approved')->orderBy('id')->get();
        $students = User::where('role', 'member')->orderBy('id')->get();

        if ($companies->isEmpty() || $students->isEmpty()) {
            return;
        }

        $categoryRequests = [
            ['Request: new category "Video Editing"', [
                ['u', 'Hello, we want to publish short tasks for editing product videos, but there is no category for video editing. Can you add it?'],
                ['a', 'Hi! Thanks for the suggestion. We added "Video Editing" this week, you can choose it now when you add a task.'],
                ['u', 'Great, thank you.'],
            ]],
            ['Request: new category "Data Entry"', [
                ['u', 'We need students to clean and enter product data into spreadsheets. Is it possible to add a "Data Entry" category?'],
            ]],
        ];

        foreach ($companies->take(2) as $i => $company) {
            [$subject, $lines] = $categoryRequests[$i];
            $this->conversation(['user_id' => $company->id, 'with_admin' => true, 'started_by' => $company->id],
                $subject, null, $lines, $company, $admin, 6 - $i * 3, $i === 1);
        }

        // Students asking about open tasks
        $questions = [
            'Hello, can I send the first part of the work early so you can check that I am going in the right direction?',
            'Hi, is there an example of a similar work you liked before? It will help me understand what you expect.',
            'Hello, if I apply, how fast do you usually answer questions during the task?',
        ];
        $answers = [
            'Hi, yes please. Sending a first part early is a great idea, we will answer within a day.',
            'Hello, yes. We will share a few examples with the student we accept.',
            null,
        ];
        $openTasks = Task::available()->with('company')->inRandomOrder()->take(3)->get();
        foreach ($openTasks as $i => $task) {
            $student = $students[$i % $students->count()];
            $lines = [['u', $questions[$i]]];
            if ($answers[$i]) {
                $lines[] = ['o', $answers[$i]];
            }
            $this->conversation(['user_id' => $student->id, 'other_id' => $task->company_id, 'started_by' => $student->id],
                'About: '.$task->title, $task->id, $lines, $student, $task->company, 4 - $i, $answers[$i] === null);
        }

        // Companies writing to students who finished their tasks
        $finished = Task::whereIn('status', Task::PAID_BY_COMPANY)->whereNotNull('assigned_student_id')
            ->with(['company', 'assignedStudent'])->latest('completed_at')->take(2)->get();
        foreach ($finished as $i => $task) {
            $this->conversation(['user_id' => $task->company_id, 'other_id' => $task->assigned_student_id, 'started_by' => $task->company_id],
                'Thank you for "'.$task->title.'"', $task->id, [
                    ['u', 'Thank you for the great work. We will publish more tasks next month, we would be happy to work with you again.'],
                    ['o', 'Thank you! I enjoyed working on it. I will watch for your next tasks.'],
                ], $task->company, $task->assignedStudent, 3 - $i, false);
        }

        // A student asking the admin for help
        $student = $students->first();
        $this->conversation(['user_id' => $student->id, 'with_admin' => true, 'started_by' => $student->id],
            'I cannot connect my payout account', null, [
                ['u', 'Hello, when I click "Connect payout account" the page opens and then closes. What should I do?'],
                ['a', 'Hi, please try again and finish all the steps on the Stripe page before closing it. If it happens again, tell us here.'],
            ], $student, $admin, 2, false);
    }

    /**
     * @param  array  $lines  [['u' | 'o' | 'a', text], ...]  u = user_id side, o = other side, a = admin
     */
    private function conversation(array $sides, string $subject, ?int $taskId, array $lines, User $user, ?User $other, int $daysAgo, bool $unreadForOther): void
    {
        $time = Carbon::now()->subDays($daysAgo)->setTime(10, 0);

        $conversation = Conversation::create($sides + [
            'other_id' => null,
            'with_admin' => false,
            'task_id' => $taskId,
            'subject' => $subject,
        ]);

        $message = null;
        foreach ($lines as $line) {
            $sender = $line[0] === 'u' ? $user : $other;
            $message = $conversation->messages()->create(['sender_id' => $sender?->id, 'body' => $line[1]]);
            $message->forceFill(['created_at' => $time, 'updated_at' => $time])->save();
            $time = $time->copy()->addMinutes(47);
        }

        $last = $time->copy()->subMinutes(47);
        $conversation->forceFill([
            'last_message_at' => $last,
            'last_message_id' => $message?->id,
            'user_read_id' => $message?->id,
            'other_read_id' => $unreadForOther ? null : $message?->id,
            'created_at' => Carbon::now()->subDays($daysAgo),
        ])->save();
    }
}
