<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        // firstOrCreate: never overwrites a value the admin already changed.
        Setting::firstOrCreate(['key' => 'platform_name'], ['value' => 'TaskBridge']);
        Setting::firstOrCreate(['key' => 'platform_currency'], ['value' => config('taskbridge.currency', 'JOD')]);
        Setting::firstOrCreate(['key' => 'support_email'], ['value' => 'support@taskbridge.example']);
    }
}
