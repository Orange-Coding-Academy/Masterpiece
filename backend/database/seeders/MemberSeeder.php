<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * 60 students / recent graduates (role = member). 6 of them are suspended.
 * Password for every seeded member and company: SEED_USER_PASSWORD (default Password@123).
 */
class MemberSeeder extends Seeder
{
    public const FIRST_NAMES = [
        'Lina', 'Omar', 'Sara', 'Yazan', 'Rama', 'Hamza', 'Dana', 'Zaid', 'Leen', 'Ahmad',
        'Noor', 'Tareq', 'Hala', 'Mohammad', 'Jana', 'Laith', 'Rahaf', 'Khaled', 'Tala', 'Saif',
        'Aseel', 'Mustafa', 'Farah', 'Anas', 'Shahd', 'Faris', 'Reem', 'Bilal', 'Malak', 'Yousef',
        'Raghad', 'Ibrahim', 'Ruba', 'Hasan', 'Sondos', 'Majd', 'Haya', 'Qusai', 'Lara', 'Amer',
        'Bayan', 'Odai', 'Nada', 'Rakan', 'Joud', 'Mahmoud', 'Yara', 'Basel', 'Dima', 'Ali',
        'Rawan', 'Suhaib', 'Aya', 'Mahdi', 'Tasneem', 'Osama', 'Hiba', 'Ammar', 'Sama', 'Ayman',
    ];

    public const LAST_NAMES = [
        'Haddad', 'Khalil', 'Nasser', 'Saleh', 'Masri', 'Qasem', 'Odeh', 'Hamdan', 'Shami', 'Zoubi',
        'Abbadi', 'Tamimi', 'Rawashdeh', 'Smadi', 'Bataineh', 'Khatib', 'Darwish', 'Jaber', 'Momani', 'Azzam',
    ];

    public const UNIVERSITIES = [
        'University of Jordan', 'Jordan University of Science and Technology', 'Yarmouk University',
        'Hashemite University', 'German Jordanian University', 'Princess Sumaya University for Technology',
        'Al-Balqa Applied University', 'Mutah University', 'Applied Science Private University', 'Al-Zaytoonah University',
    ];

    public const MAJORS = [
        'Computer Science', 'Software Engineering', 'Computer Information Systems', 'Graphic Design', 'Marketing',
        'Business Administration', 'Data Science', 'Multimedia Technology', 'English Language and Literature', 'Industrial Engineering',
    ];

    public function run(): void
    {
        $password = Hash::make(env('SEED_USER_PASSWORD', 'Password@123'));
        $bios = [
            'Final-year student who enjoys turning ideas into clean, working products.',
            'Recent graduate looking for real projects to grow a professional portfolio.',
            'Detail-oriented and curious; I like learning new tools on real tasks.',
            'Passionate about design systems, accessibility and user research.',
            'I love data, dashboards and finding the story behind the numbers.',
            null,
        ];

        foreach (self::FIRST_NAMES as $i => $first) {
            $last = self::LAST_NAMES[($i * 7) % count(self::LAST_NAMES)];
            $email = Str::lower($first.'.'.$last.($i + 1)).'@student.taskbridge.test';

            if (User::where('email', $email)->exists()) {
                continue;
            }

            // Spread registrations across the previous six months.
            $joined = now()->subDays(mt_rand(3, 182))->setTime(mt_rand(8, 21), mt_rand(0, 59));

            User::forceCreate([
                'first_name' => $first,
                'last_name' => $last,
                'name' => $first.' '.$last,
                'email' => $email,
                'password' => $password,
                'phone' => '+962 7'.mt_rand(7, 9).' '.mt_rand(100, 999).' '.mt_rand(1000, 9999),
                'role' => User::ROLE_MEMBER,
                // Every 10th member is suspended (6 in total).
                'status' => $i % 10 === 7 ? User::STATUS_SUSPENDED : User::STATUS_ACTIVE,
                'approval_status' => User::APPROVAL_APPROVED,
                'university' => self::UNIVERSITIES[$i % count(self::UNIVERSITIES)],
                'major' => self::MAJORS[($i * 3) % count(self::MAJORS)],
                'graduation_year' => 2023 + ($i % 5),
                'bio' => $bios[$i % count($bios)],
                'email_verified_at' => $joined,
                'created_at' => $joined,
                'updated_at' => $joined,
            ]);
        }
    }
}
