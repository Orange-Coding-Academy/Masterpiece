<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's application to a task. The company is reached through the task
 * ($application->task->company) — company_id is not duplicated here.
 */
class Application extends Model
{
    public const STATUSES = ['pending', 'accepted', 'rejected'];

    protected $fillable = ['task_id', 'student_id', 'cover_letter', 'proposed_solution', 'extra_links', 'status', 'company_feedback'];

    protected function casts(): array
    {
        return ['extra_links' => 'array'];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
