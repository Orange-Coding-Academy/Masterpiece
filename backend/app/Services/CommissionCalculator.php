<?php

namespace App\Services;

use App\Models\CommissionRule;
use RuntimeException;

/**
 * All money math happens here, on the server, using integer cents so that
 * floating-point rounding can never change a financial amount.
 *
 *   commission_amount = gross_amount × commission_percentage / 100   (rounded half-up to 0.01)
 *   student_amount    = gross_amount − commission_amount
 */
class CommissionCalculator
{
    /** Finds the active rule whose range contains the amount (min <= amount <= max, max NULL = no limit). */
    public function ruleFor(string|float|int $amount): CommissionRule
    {
        $cents = $this->toCents($amount);

        $rule = CommissionRule::active()->orderBy('min_amount')->get()->first(function (CommissionRule $rule) use ($cents) {
            $min = $this->toCents($rule->min_amount);
            $max = $rule->max_amount === null ? null : $this->toCents($rule->max_amount);

            return $cents >= $min && ($max === null || $cents <= $max);
        });

        if (! $rule) {
            throw new RuntimeException('No active commission rule covers this amount.');
        }

        return $rule;
    }

    /**
     * @return array{gross_amount: string, commission_percentage: string, commission_amount: string, student_amount: string, rule_id: int|null, rule_name: string|null}
     */
    public function calculate(string|float|int $grossAmount, ?CommissionRule $rule = null): array
    {
        $rule ??= $this->ruleFor($grossAmount);

        return $this->calculateWithPercentage($grossAmount, $rule->percentage) + [
            'rule_id' => $rule->id,
            'rule_name' => $rule->name,
        ];
    }

    /**
     * @return array{gross_amount: string, commission_percentage: string, commission_amount: string, student_amount: string}
     */
    public function calculateWithPercentage(string|float|int $grossAmount, string|float|int $percentage): array
    {
        $grossCents = $this->toCents($grossAmount);
        $basisPoints = (int) round(((float) $percentage) * 100); // 15.00% -> 1500

        // Integer half-up rounding: cents × bp / 10000
        $commissionCents = intdiv($grossCents * $basisPoints + 5000, 10000);
        $studentCents = $grossCents - $commissionCents;

        return [
            'gross_amount' => $this->fromCents($grossCents),
            'commission_percentage' => number_format($basisPoints / 100, 2, '.', ''),
            'commission_amount' => $this->fromCents($commissionCents),
            'student_amount' => $this->fromCents($studentCents),
        ];
    }

    public function toCents(string|float|int|null $amount): int
    {
        return (int) round(((float) $amount) * 100);
    }

    public function fromCents(int $cents): string
    {
        return number_format($cents / 100, 2, '.', '');
    }
}
