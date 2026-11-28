<?php

namespace Database\Seeders;

use App\Models\Skill;
use Illuminate\Database\Seeder;

class SkillSeeder extends Seeder
{
    public function run(): void
    {
        // The first twenty already exist in the masterpiece database.
        $skills = [
            'Development' => ['PHP', 'Laravel', 'JavaScript', 'HTML', 'CSS', 'Python', 'React', 'Flutter', 'WordPress'],
            'Database' => ['MySQL'],
            'Design' => ['Figma', 'Adobe Photoshop', 'Adobe Illustrator', 'UI Design', 'UX Design', 'Canva'],
            'Marketing' => ['SEO', 'Social Media Marketing', 'Email Marketing', 'Google Analytics'],
            'Multimedia' => ['Video Editing', 'Motion Graphics'],
          
        ];

        foreach ($skills as $category => $names) {
            foreach ($names as $name) {
                Skill::firstOrCreate(['name' => $name], ['slug' => Skill::uniqueSlug($name), 'category' => $category]);
            }
        }
    }
}
