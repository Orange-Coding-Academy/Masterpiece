<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Task extends Model
{
    /**
     * The life of a task. The same names are used in the database, the API and the website:
     *
     *   draft                    the company saved it but did not publish it
     *   open                     published, students can apply
     *   in_progress              the company accepted a student, the student is working
     *   under_review             the student sent the work, the company is checking it
     *   changes_requested        the company sent the work back to the student
     *   awaiting_admin_approval  the company approved the work and paid (the money is with TaskBridge)
     *   completed                the admin sent the money to the student
     *   cancelled                the task was stopped
     */
    public const STATUSES = [
        'draft', 'open', 'in_progress', 'under_review', 'changes_requested',
        'awaiting_admin_approval', 'completed', 'cancelled',
    ];

    /** The task is finished for the company (it approved the work and paid). */
    public const PAID_BY_COMPANY = ['awaiting_admin_approval', 'completed'];

    /** The student is working on the task (it shows in "My tasks"). */
    public const ACTIVE_FOR_STUDENT = ['in_progress', 'changes_requested', 'under_review'];

    protected $fillable = [
        'company_id', 'category_id', 'assigned_student_id', 'title', 'slug', 'description',
        'requirements', 'expected_deliverables', 'budget', 'deadline', 'estimated_days',
        'required_skills', 'required_tools', 'programming_languages', 'workflow_instructions',
        'coding_example', 'submission_description', 'submission_link', 'submission_files',
        'revision_feedback', 'status',
        'submitted_at', 'completed_at', 'ai_score', 'ai_review', 'ai_reviewed_at', 'student_plan',
    ];

    /** Names shown to people. */
    public const STATUS_LABELS = [
        'draft' => 'Draft',
        'open' => 'Open',
        'in_progress' => 'In progress',
        'under_review' => 'Under review',
        'changes_requested' => 'Changes requested',
        'awaiting_admin_approval' => 'Awaiting admin approval',
        'completed' => 'Completed',
        'cancelled' => 'Cancelled',
    ];

    protected function casts(): array
    {
        return [
            'budget' => 'decimal:2',
            'deadline' => 'date',
            'estimated_days' => 'integer',
            'required_skills' => 'array',
            'required_tools' => 'array',
            'programming_languages' => 'array',
            'submitted_at' => 'datetime',
            'completed_at' => 'datetime',
            'ai_score' => 'integer',
            'ai_review' => 'array',
            'submission_files' => 'array',
            'ai_reviewed_at' => 'datetime',
            'student_plan' => 'array',
        ];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(User::class, 'company_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function assignedStudent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_student_id');
    }

    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    /** Shown on the website, e.g. "Under review". */
    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? $this->status;
    }

    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }

    /**
     * Names of the required skills, e.g. ['Figma', 'Laravel'].
     * Older tasks keep skill ids and new tasks keep names; this works for both.
     */
    public function skillNames(): array
    {
        return array_column(Skill::resolve($this->required_skills ?? []), 'name');
    }

    /**
     * The submitted files with a download link for each one.
     */
    public function submissionFiles(): array
    {
        $files = [];
        foreach ($this->submission_files ?? [] as $file) {
            $files[] = [
                'name' => $file['name'],
                'size' => $file['size'] ?? null,
                'type' => $file['type'] ?? null,
                'url' => User::fileUrl($file['path']),
            ];
        }

        return $files;
    }

    /**
     * Tasks a student can still apply for: open, and the deadline has not passed.
     * A task is open until the end of its deadline day.
     */
    public function scopeAvailable($query)
    {
        return $query->where('status', 'open')
            ->where(fn ($q) => $q->whereNull('deadline')->orWhereDate('deadline', '>=', now()->toDateString()));
    }
}
