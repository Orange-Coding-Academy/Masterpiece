<?php

namespace Database\Seeders;

use App\Models\CommissionRule;
use Illuminate\Database\Seeder;

class CommissionRuleSeeder extends Seeder
{
    /** Default policy: below 50 → 15%, 50 and above → 10%. Only created when no rules exist. */
    public function run(): void
    {
        if (CommissionRule::exists()) {
            return;
        }

        CommissionRule::create([
            'name' => 'Standard Micro Task Commission',
            'min_amount' => '0.00',
            'max_amount' => '49.99',
            'percentage' => '15.00',
            'is_active' => true,
        ]);

        CommissionRule::create([
            'name' => 'Standard Task Commission',
            'min_amount' => '50.00',
            'max_amount' => null,
            'percentage' => '10.00',
            'is_active' => true,
        ]);
    }
}
