<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * php artisan db:seed
 *
 * Every seeder is idempotent: running it again does not duplicate data, and existing
 * categories, skills and users (matched by name / email) are preserved.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Fixed seed: the same sample data on every machine.
        mt_srand(20261128);

        $this->call([
            SettingSeeder::class,
            CommissionRuleSeeder::class,
            AdminSeeder::class,
            CategorySeeder::class,
            SkillSeeder::class,
            MemberSeeder::class,
            CompanySeeder::class,
            MarketplaceSeeder::class, // tasks, applications and payments (kept consistent together)
            PortfolioSeeder::class,
            NotificationSeeder::class, // sample notifications for companies
            TrainingSeeder::class, // training opportunities + applications (after the notifications)
            MessageSeeder::class, // sample conversations (admin, companies, students)
        ]);
    }
}
