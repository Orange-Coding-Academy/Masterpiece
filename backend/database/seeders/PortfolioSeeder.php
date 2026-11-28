<?php

namespace Database\Seeders;

use App\Models\Portfolio;
use App\Models\Skill;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * 30 student portfolios. Skills are stored as skill IDs in JSON; completed projects
 * come from the student's completed tasks plus a personal project.
 */
class PortfolioSeeder extends Seeder
{
    public function run(): void
    {
        $skillIds = Skill::pluck('id')->all();
        if (! $skillIds) {
            return;
        }

        $students = User::members()->where('status', 'active')->orderBy('id')->limit(30)->get();
        $summaries = [
            'Front-end focused developer who enjoys building accessible, responsive interfaces.',
            'Designer with a research-first approach and a love for clean visual systems.',
            'Analytical thinker who turns raw data into clear business insights.',
            'Content creator and copywriter writing in Arabic and English.',
            'Full-stack learner working with Laravel, MySQL and modern JavaScript.',
        ];

        foreach ($students as $i => $student) {
            if (Portfolio::where('student_id', $student->id)->exists()) {
                continue;
            }

            $count = mt_rand(3, 6);
            $skills = [];
            while (count($skills) < $count) {
                $skills[$skillIds[mt_rand(0, count($skillIds) - 1)]] = true;
            }

            $projects = Task::where('assigned_student_id', $student->id)->where('status', 'completed')
                ->get(['id', 'title', 'updated_at'])
                ->map(fn ($t) => ['title' => $t->title, 'description' => 'Completed through TaskBridge.', 'year' => (int) $t->updated_at->format('Y'), 'task_id' => $t->id])
                ->push(['title' => 'Graduation project', 'description' => 'Academic project presented to the university committee.', 'year' => (int) ($student->graduation_year ?? now()->year)])
                ->values()->all();

            Portfolio::forceCreate([
                'student_id' => $student->id,
                'professional_summary' => $summaries[$i % count($summaries)],
                'skills' => array_map('intval', array_keys($skills)),
                'completed_projects' => $projects,
                'created_at' => $student->created_at->copy()->addDays(1),
                'updated_at' => $student->created_at->copy()->addDays(1),
            ]);
        }
    }
}
