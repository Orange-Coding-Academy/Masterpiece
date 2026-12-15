<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * 1) The same task status names everywhere:
 *      submitted           -> under_review
 *      revision_requested  -> changes_requested
 *      completed but the student is not paid yet -> awaiting_admin_approval
 *
 * 2) New columns for the student pages:
 *      users.stripe_account_id        the student's Stripe account (to receive money)
 *      users.portfolio_slug           the address of the public portfolio page
 *      tasks.student_plan             the AI plan for solving the task
 *      applications.extra_links       links the student adds to an application
 *      portfolios.headline, ...       the AI portfolio
 *      payments.stripe_charge_id      the company payment, used to send the student's share
 *      payments.stripe_transfer_id    the money sent to the student
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::table('tasks')->where('status', 'submitted')->update(['status' => 'under_review']);
        DB::table('tasks')->where('status', 'revision_requested')->update(['status' => 'changes_requested']);

        // Completed tasks whose student has not been paid yet are waiting for the admin.
        $waitingTaskIds = DB::table('payments')->where('status', 'received')->pluck('task_id');
        DB::table('tasks')->whereIn('id', $waitingTaskIds)->where('status', 'completed')
            ->update(['status' => 'awaiting_admin_approval']);

        // "Completed" tasks that the company has not paid yet are still under review.
        $unpaidTaskIds = DB::table('payments')->whereIn('status', ['pending', 'failed'])->pluck('task_id');
        DB::table('tasks')->whereIn('id', $unpaidTaskIds)->where('status', 'completed')
            ->update(['status' => 'under_review']);

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'stripe_account_id')) {
                $table->string('stripe_account_id')->nullable()->after('avatar');
            }
            if (! Schema::hasColumn('users', 'portfolio_slug')) {
                $table->string('portfolio_slug')->nullable()->unique()->after('stripe_account_id');
            }
        });

        Schema::table('tasks', function (Blueprint $table) {
            if (! Schema::hasColumn('tasks', 'student_plan')) {
                $table->json('student_plan')->nullable()->after('ai_reviewed_at');
            }
        });

        Schema::table('applications', function (Blueprint $table) {
            if (! Schema::hasColumn('applications', 'extra_links')) {
                $table->json('extra_links')->nullable()->after('proposed_solution');
            }
        });

        Schema::table('portfolios', function (Blueprint $table) {
            if (! Schema::hasColumn('portfolios', 'headline')) {
                $table->string('headline')->nullable()->after('student_id');
            }
            if (! Schema::hasColumn('portfolios', 'links')) {
                $table->json('links')->nullable()->after('completed_projects');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (! Schema::hasColumn('payments', 'stripe_charge_id')) {
                $table->string('stripe_charge_id')->nullable()->after('stripe_payment_intent_id');
            }
            if (! Schema::hasColumn('payments', 'stripe_transfer_id')) {
                $table->string('stripe_transfer_id')->nullable()->after('stripe_charge_id');
            }
        });
    }

    public function down(): void
    {
        DB::table('tasks')->where('status', 'under_review')->update(['status' => 'submitted']);
        DB::table('tasks')->where('status', 'changes_requested')->update(['status' => 'revision_requested']);
        DB::table('tasks')->where('status', 'awaiting_admin_approval')->update(['status' => 'completed']);

        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['stripe_account_id', 'portfolio_slug']));
        Schema::table('tasks', fn (Blueprint $table) => $table->dropColumn('student_plan'));
        Schema::table('applications', fn (Blueprint $table) => $table->dropColumn('extra_links'));
        Schema::table('portfolios', fn (Blueprint $table) => $table->dropColumn(['headline', 'links']));
        Schema::table('payments', fn (Blueprint $table) => $table->dropColumn(['stripe_charge_id', 'stripe_transfer_id']));
    }
};
