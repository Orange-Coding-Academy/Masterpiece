<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's application to a training.
 * pending -> accepted -> completed (added to the portfolio), or pending -> rejected.
 */
class TrainingApplication extends Model
{
    public const STATUSES = ['pending', 'accepted', 'rejected', 'completed'];

    public const STATUS_LABELS = [
        'pending' => 'Waiting for answer',
        'accepted' => 'Accepted',
        'rejected' => 'Not selected',
        'completed' => 'Completed',
    ];

    protected $fillable = ['training_id', 'student_id', 'cover_letter', 'links', 'status', 'company_note', 'completed_at'];

    protected function casts(): array
    {
        return [
            'links' => 'array',
            'completed_at' => 'datetime',
        ];
    }

    public function training(): BelongsTo
    {
        return $this->belongsTo(Training::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function statusLabel(): string
    {
        return self::STATUS_LABELS[$this->status] ?? ucfirst((string) $this->status);
    }
}
