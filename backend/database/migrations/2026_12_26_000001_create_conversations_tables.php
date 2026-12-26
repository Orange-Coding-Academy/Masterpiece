<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Messages inside the website.
 *
 * A conversation is between two sides:
 *   - with_admin = true  : a company or student  <->  the TaskBridge admin team (any admin can answer)
 *                          user_id = the company or student, other_id = null
 *   - with_admin = false : a company  <->  a student (user_id started it, other_id is the other side)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('other_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->boolean('with_admin')->default(false);
            $table->foreignId('started_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('task_id')->nullable()->constrained('tasks')->nullOnDelete();
            $table->string('subject', 150);
            $table->timestamp('last_message_at')->nullable();
            $table->unsignedBigInteger('last_message_id')->nullable();
            $table->unsignedBigInteger('user_read_id')->nullable();  // last message the user_id side has read
            $table->unsignedBigInteger('other_read_id')->nullable(); // same for the other side (or the admin team)
            $table->timestamps();

            $table->index(['user_id', 'last_message_at']);
            $table->index(['other_id', 'last_message_at']);
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('body');
            $table->timestamps();

            $table->index(['conversation_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
