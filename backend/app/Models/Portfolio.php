<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Portfolio extends Model
{
    protected $fillable = ['student_id', 'headline', 'professional_summary', 'skills', 'completed_projects', 'links'];

    protected function casts(): array
    {
        return [
            'skills' => 'array',
            'completed_projects' => 'array',
            'links' => 'array',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
