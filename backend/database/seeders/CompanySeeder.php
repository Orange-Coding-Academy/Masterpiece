<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * 20 fictional companies: 14 approved (1 of them suspended), 4 pending, 2 rejected.
 * All names are invented for the demo — no real partnerships are implied.
 */
class CompanySeeder extends Seeder
{
    public const COMPANIES = [
        // [company name, industry, representative first, last, approval, status]
        ['Nabd Digital', 'Software Development', 'Rami', 'Haddad', 'approved', 'active'],
        ['Petra Code Studio', 'Software Development', 'Maya', 'Khoury', 'approved', 'active'],
        ['Zaytoon Media', 'Marketing & Advertising', 'Kareem', 'Nimri', 'approved', 'active'],
     
    ];

    public function run(): void
    {
        $password = Hash::make(env('SEED_DEMO_PASSWORD', 'Password@123'));

        foreach (self::COMPANIES as $i => [$company, $industry, $first, $last, $approval, $status]) {
            $slug = strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', $company));
            $email = 'hello@'.$slug.'.example';

            if (User::where('email', $email)->exists()) {
                continue;
            }

            // Approved companies registered earlier; pending ones are recent.
            $joined = $approval === 'pending'
                ? now()->subDays(mt_rand(1, 20))
                : now()->subDays(mt_rand(120, 185));
            $joined->setTime(mt_rand(8, 18), mt_rand(0, 59));

            User::forceCreate([
                'first_name' => $first,
                'last_name' => $last,
                'name' => $first.' '.$last,
                'email' => $email,
                'password' => $password,
                'phone' => '+962 6 '.mt_rand(500, 599).' '.mt_rand(1000, 9999),
                'role' => User::ROLE_COMPANY,
                'status' => $status,
                'approval_status' => $approval,
                'company_name' => $company,
                'company_industry' => $industry,
                'company_website' => 'https://'.$slug.'.example',
                'company_description' => "{$company} is a {$industry} team based in Jordan. We work with emerging talent on focused, paid tasks that make a real difference to our customers.",
                'email_verified_at' => $joined,
                'created_at' => $joined,
                'updated_at' => $joined,
            ]);
        }
    }
}
