<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Why this column is needed:
 * The payments table has a single "paid_at" timestamp, which TaskBridge uses for the
 * moment the STUDENT PAYOUT was completed. Financial reports also need the moment the
 * COMPANY PAYMENT was received (revenue is recognised then, not at payout time).
 * This is the only schema change TaskBridge makes to the existing database: one
 * nullable column, nothing renamed or removed.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('payments', 'received_at')) {
            return;
        }

        Schema::table('payments', function (Blueprint $table) {
            $table->timestamp('received_at')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('payments', 'received_at')) {
            Schema::table('payments', function (Blueprint $table) {
                $table->dropColumn('received_at');
            });
        }
    }
};
