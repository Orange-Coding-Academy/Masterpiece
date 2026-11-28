<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        // The first eight already exist in the masterpiece database; firstOrCreate keeps them.
        $categories = [
            ['Web Development', 'web-development', 'Websites and web applications'],
            ['Mobile Development', 'mobile-development', 'Mobile applications'],
            ['UI/UX Design', 'uiux-design', 'User interface and experience design'],
            ['Digital Marketing', 'digital-marketing', 'Digital marketing services'],
            ['Video Editing', 'video-editing', 'Video production and editing'],
          
        ];

        foreach ($categories as [$name, $slug, $description]) {
            Category::firstOrCreate(['name' => $name], ['slug' => $slug, 'description' => $description, 'is_active' => true]);
        }
    }
}
