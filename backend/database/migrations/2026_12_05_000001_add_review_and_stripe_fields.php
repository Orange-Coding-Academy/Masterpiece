<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Fields needed by the company area:
 *  - tasks: when the work was submitted / completed, and the AI review result
 *  - payments: the Stripe Checkout session that paid the task
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'submitted_at')) {
                $table->timestamp('submitted_at')->nullable()->after('revision_feedback');
            }
            if (! Schema::hasColumn('tasks', 'completed_at')) {
                $table->timestamp('completed_at')->nullable()->after('submitted_at');
            }
            if (! Schema::hasColumn('tasks', 'ai_score')) {
                $table->unsignedTinyInteger('ai_score')->nullable()->after('completed_at');
            }
            if (! Schema::hasColumn('tasks', 'ai_review')) {
                $table->json('ai_review')->nullable()->after('ai_score');
            }
            if (! Schema::hasColumn('tasks', 'ai_reviewed_at')) {
                $table->timestamp('ai_reviewed_at')->nullable()->after('ai_review');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (! Schema::hasColumn('payments', 'stripe_checkout_session_id')) {
                $table->string('stripe_checkout_session_id')->nullable()->unique()->after('stripe_payment_intent_id');
            }
        });

        // Fill the new dates for tasks that already exist, so the reports have data.
        DB::table('tasks')
            ->whereIn('status', ['submitted', 'revision_requested', 'completed'])
            ->whereNull('submitted_at')
            ->update(['submitted_at' => DB::raw('updated_at')]);

        $completedTasks = DB::table('tasks')->where('status', 'completed')->whereNull('completed_at')->get(['id', 'updated_at']);
        foreach ($completedTasks as $task) {
            $receivedAt = DB::table('payments')->where('task_id', $task->id)->value('received_at');
            DB::table('tasks')->where('id', $task->id)->update(['completed_at' => $receivedAt ?? $task->updated_at]);
        }
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            if (Schema::hasColumn('payments', 'stripe_checkout_session_id')) {
                $table->dropUnique(['stripe_checkout_session_id']);
                $table->dropColumn('stripe_checkout_session_id');
            }
        });

        Schema::table('tasks', function (Blueprint $table) {
            foreach (['ai_reviewed_at', 'ai_review', 'ai_score', 'completed_at', 'submitted_at'] as $column) {
                if (Schema::hasColumn('tasks', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
