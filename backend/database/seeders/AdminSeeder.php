<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Development-only administrator.
 * Credentials come from .env (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD), default
 * admin@masterpiece.com / Admin@12345. Skipped in production unless explicitly allowed.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $config = config('taskbridge.seed_admin');

        if (app()->environment('production') && ! $config['allow_in_production']) {
            $this->command?->warn('AdminSeeder skipped in production.');

            return;
        }

        $admin = User::where('email', $config['email'])->first();

        if ($admin) {
            // Keep the existing admin account. Only promote/activate it, and reset the
            // password when SEED_ADMIN_RESET_PASSWORD=true.
            $admin->forceFill([
                'role' => User::ROLE_ADMIN,
                'status' => User::STATUS_ACTIVE,
                'approval_status' => User::APPROVAL_APPROVED,
                'first_name' => $admin->first_name ?: 'Masterpiece',
                'last_name' => $admin->last_name ?: 'Admin',
            ]);
            if (filter_var($config['reset_password'], FILTER_VALIDATE_BOOLEAN)) {
                $admin->password = $config['password'];
                $this->command?->info('Admin password reset from SEED_ADMIN_PASSWORD.');
            }
            $admin->save();

            return;
        }

        User::forceCreate([
            'first_name' => 'Masterpiece',
            'last_name' => 'Admin',
            'name' => 'Masterpiece Admin',
            'email' => $config['email'],
            'password' => $config['password'], // hashed by the model cast
            'phone' => '+962 6 000 0000',
            'role' => User::ROLE_ADMIN,
            'status' => User::STATUS_ACTIVE,
            'approval_status' => User::APPROVAL_APPROVED,
            'email_verified_at' => now(),
        ]);
    }
}
