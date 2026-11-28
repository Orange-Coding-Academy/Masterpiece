<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Preserved for future phases (dispute resolution). No management page in Phase 1.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('disputes')) {
            return;
        }

        Schema::create('disputes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->foreignId('opened_by')->constrained('users')->cascadeOnDelete();
            $table->text('reason');
            $table->text('admin_decision')->nullable();
            $table->string('status', 30)->default('open')->index();
            $table->string('resolution', 30)->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('disputes');
    }
};
