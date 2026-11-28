<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class CommissionRule extends Model
{
    protected $fillable = ['name', 'min_amount', 'max_amount', 'percentage', 'is_active'];

    protected function casts(): array
    {
        return [
            'min_amount' => 'decimal:2',
            'max_amount' => 'decimal:2',
            'percentage' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'min_amount' => $this->min_amount,
            'max_amount' => $this->max_amount,
            'percentage' => $this->percentage,
            'is_active' => $this->is_active,
        ];
    }
}
