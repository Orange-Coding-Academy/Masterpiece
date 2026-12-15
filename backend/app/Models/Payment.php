<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One payment record per task.
 *
 * Status lifecycle:
 *  - pending  : the company has not paid yet
 *  - received : company payment confirmed (received_at); student payout pending
 *  - paid     : student payout completed (paid_at)
 *  - failed   : the payment could not be completed
 */
class Payment extends Model
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_RECEIVED = 'received';
    public const STATUS_PAID = 'paid';
    public const STATUS_FAILED = 'failed';

    public const STATUSES = ['pending', 'received', 'paid', 'failed'];

    protected $fillable = [
        'task_id', 'company_id', 'student_id', 'gross_amount', 'commission_percentage',
        'commission_amount', 'student_amount', 'stripe_payment_intent_id', 'stripe_checkout_session_id', 'status',
        'received_at', 'paid_at', 'stripe_charge_id', 'stripe_transfer_id',
    ];

    protected function casts(): array
    {
        return [
            'gross_amount' => 'decimal:2',
            'commission_percentage' => 'decimal:2',
            'commission_amount' => 'decimal:2',
            'student_amount' => 'decimal:2',
            'received_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(User::class, 'company_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
