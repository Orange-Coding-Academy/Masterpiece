<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Task extends Model
{
    /** Task lifecycle used everywhere (backend, seeders, API and frontend). */
    public const STATUSES = ['draft', 'open', 'in_progress', 'submitted', 'revision_requested', 'completed', 'cancelled'];

    protected $fillable = [
        'company_id', 'category_id', 'assigned_student_id', 'title', 'slug', 'description',
        'requirements', 'expected_deliverables', 'budget', 'deadline', 'estimated_days',
        'required_skills', 'required_tools', 'programming_languages', 'workflow_instructions',
        'coding_example', 'submission_description', 'revision_feedback', 'status',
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

    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }
}
