<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * 20 fictional companies: 14 approved (1 of them suspended), 4 pending, 2 rejected.
 * Company names are fictional; no real partnerships are implied.
 */
class CompanySeeder extends Seeder
{
    public const COMPANIES = [
        // [company name, industry, representative first, last, approval, status]
        ['Nabd Digital', 'Software Development', 'Rami', 'Haddad', 'approved', 'active'],
        ['Petra Code Studio', 'Software Development', 'Maya', 'Khoury', 'approved', 'active'],
        ['Zaytoon Media', 'Marketing & Advertising', 'Kareem', 'Nimri', 'approved', 'active'],
        ['Wadi Analytics', 'Data & Analytics', 'Hind', 'Sabbagh', 'approved', 'active'],
        ['Qamar Creative', 'Design Agency', 'Tamer', 'Ghanem', 'approved', 'active'],
        ['Naseej Pay', 'Financial Technology', 'Lubna', 'Hijazi', 'approved', 'active'],
        ['Sanad Learning', 'Education Technology', 'Fadi', 'Awad', 'approved', 'active'],
        ['Rawabi Care', 'Healthcare', 'Nisreen', 'Kanaan', 'approved', 'active'],
        ['Jasmine Market', 'E-commerce', 'Samer', 'Hourani', 'approved', 'active'],
        ['Aqaba Shores Travel', 'Tourism & Hospitality', 'Rasha', 'Daoud', 'approved', 'active'],
        ['Dar Al Kalima', 'Publishing', 'Waleed', 'Shahin', 'approved', 'active'],
        ['Falak Mobility', 'Transportation', 'Nadine', 'Karam', 'approved', 'active'],
        ['Marj Foods', 'Food & Beverage', 'Issa', 'Halaseh', 'approved', 'active'],
        ['Lumen Spaces', 'Architecture', 'Ghada', 'Qubain', 'approved', 'suspended'],
        ['Orbit Commerce', 'E-commerce', 'Hazem', 'Fakhoury', 'pending', 'active'],
        ['Najma Insights', 'Consulting', 'Ola', 'Barakat', 'pending', 'active'],
        ['Sahel Logistics', 'Logistics', 'Murad', 'Atallah', 'pending', 'active'],
        ['Bayt Al Fann', 'Arts & Culture', 'Salma', 'Nabulsi', 'pending', 'active'],
        ['QuickLead Promotions', 'Marketing & Advertising', 'Adel', 'Sawalha', 'rejected', 'active'],
        ['Fast Grades Hub', 'Education Services', 'Majed', 'Tarawneh', 'rejected', 'active'],
    ];

    public function run(): void
    {
        $password = Hash::make(env('SEED_USER_PASSWORD', 'Password@123'));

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
