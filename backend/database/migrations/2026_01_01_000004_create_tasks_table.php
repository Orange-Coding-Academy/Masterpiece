<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('tasks')) {
            return;
        }

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->foreignId('assigned_student_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->longText('description');
            $table->text('requirements')->nullable();
            $table->text('expected_deliverables')->nullable();
            $table->decimal('budget', 10, 2);
            $table->date('deadline')->nullable();
            $table->unsignedInteger('estimated_days')->nullable();
            $table->json('required_skills')->nullable();
            $table->json('required_tools')->nullable();
            $table->json('programming_languages')->nullable();
            $table->longText('workflow_instructions')->nullable();
            $table->longText('coding_example')->nullable();
            $table->longText('submission_description')->nullable();
            $table->text('revision_feedback')->nullable();
            $table->string('status', 30)->default('draft')->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tasks');
    }
};
