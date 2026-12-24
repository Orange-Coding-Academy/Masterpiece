<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Training (internship) opportunities that companies post for students.
 * They are free (unpaid) and are shown to everyone right away.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trainings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->text('description');
            $table->text('what_you_will_learn')->nullable();
            $table->text('requirements')->nullable();
            $table->json('skills')->nullable();              // skill names, e.g. ["React", "Figma"]
            $table->enum('mode', ['onsite', 'remote', 'hybrid'])->default('onsite');
            $table->string('location')->nullable();           // city, for onsite and hybrid
            $table->unsignedSmallInteger('duration_weeks');
            $table->date('start_date')->nullable();
            $table->date('deadline');                         // last day to apply
            $table->unsignedSmallInteger('seats')->default(1);
            $table->enum('status', ['open', 'closed'])->default('open');
            $table->timestamps();
        });

        Schema::create('training_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('training_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->text('cover_letter');
            $table->json('links')->nullable();
            $table->enum('status', ['pending', 'accepted', 'rejected', 'completed'])->default('pending');
            $table->text('company_note')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->unique(['training_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_applications');
        Schema::dropIfExists('trainings');
    }
};
