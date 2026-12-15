<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Portfolio;
use App\Models\Skill;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * A portfolio for every student, made from the student's real data:
 *  - projects = the student's completed tasks (the same ones the AI adds on completion)
 *    plus one graduation project
 *  - skills   = the skills of the tasks the student finished, works on or applied for,
 *    plus the basic skills of the student's major
 */
class PortfolioSeeder extends Seeder
{
    /** Basic skills for each major (only the ones that exist in the skills table are used). */
    private const MAJOR_SKILLS = [
        'Computer Science' => ['JavaScript', 'PHP', 'MySQL', 'HTML'],
        'Software Engineering' => ['JavaScript', 'React', 'Laravel', 'CSS'],
        'Computer Information Systems' => ['MySQL', 'PHP', 'Excel'],
        'Graphic Design' => ['Figma', 'Adobe Photoshop', 'Adobe Illustrator', 'Canva'],
        'Multimedia Technology' => ['Video Editing', 'Motion Graphics', 'Figma'],
        'Data Science' => ['Python', 'Excel', 'Power BI', 'Data Analysis'],
        'Business Administration' => ['Excel', 'Data Analysis', 'Google Analytics'],
        'Marketing' => ['Social Media Marketing', 'Copywriting', 'SEO', 'Email Marketing'],
        'English Language and Literature' => ['Copywriting', 'Content Writing', 'Arabic–English Translation'],
        'Industrial Engineering' => ['Excel', 'Data Analysis', 'Power BI'],
    ];

    private const HEADLINES = [
        'Computer Science' => 'Web developer building clean, working products',
        'Software Engineering' => 'Software engineering student and full-stack developer',
        'Computer Information Systems' => 'Systems and database student who builds practical tools',
        'Graphic Design' => 'Graphic designer with a love for clean visual systems',
        'Multimedia Technology' => 'Multimedia creator: video, motion and design',
        'Data Science' => 'Data student who turns numbers into clear insights',
        'Business Administration' => 'Business student focused on research and analysis',
        'Marketing' => 'Marketing student creating content that connects',
        'English Language and Literature' => 'Writer and translator in Arabic and English',
        'Industrial Engineering' => 'Engineer who improves processes with data',
    ];

    public function run(): void
    {
        $catalogue = Skill::query()->get(['id', 'name']);
        $skillIdByName = $catalogue->pluck('id', 'name');
        $catalogue = $catalogue->keyBy('id');

        $students = User::members()->orderBy('id')->get();

        foreach ($students as $student) {
            if (Portfolio::where('student_id', $student->id)->exists()) {
                continue;
            }

            // The tasks this student finished (completed = the student got the money).
            $completed = Task::with(['company', 'category'])
                ->where('assigned_student_id', $student->id)
                ->where('status', 'completed')
                ->orderBy('completed_at')
                ->get();

            // Skills: from all the tasks the student is connected to, then the major.
            $taskIds = Task::where('assigned_student_id', $student->id)->pluck('id')
                ->merge(Application::where('student_id', $student->id)->pluck('task_id'))
                ->unique();
            $skillNames = [];
            foreach (Task::whereIn('id', $taskIds)->get() as $task) {
                foreach (Skill::resolve($task->required_skills ?? [], $catalogue) as $skill) {
                    $skillNames[] = $skill['name'];
                }
            }
            $skillNames = array_merge($skillNames, self::MAJOR_SKILLS[$student->major] ?? []);
            $skillIds = collect($skillNames)->map(fn ($name) => $skillIdByName[$name] ?? null)->filter()->unique()->take(10)->values()->all();

            // Projects: graduation project first (oldest), then the completed tasks by date.
            $projects = [[
                'title' => ($student->major ?? 'University').' graduation project',
                'company' => null,
                'category' => 'University',
                'description' => 'Final-year project presented to the committee at '.($student->university ?? 'the university').'.',
                'outcome' => null,
                'skills' => array_slice(self::MAJOR_SKILLS[$student->major] ?? [], 0, 3),
                'year' => (int) ($student->graduation_year ?? now()->year),
            ]];
            foreach ($completed as $task) {
                $projects[] = [
                    'task_id' => $task->id,
                    'title' => $task->title,
                    'company' => $task->company?->company_name,
                    'category' => $task->category?->name,
                    'description' => 'Delivered for '.($task->company?->company_name ?? 'a company').' through TaskBridge: '.lcfirst($task->title).'.',
                    'outcome' => 'Approved by the company and paid on time.',
                    'skills' => $task->skillNames(),
                    'year' => (int) ($task->completed_at ?? $task->updated_at)->format('Y'),
                ];
            }

            $count = $completed->count();
            $summary = trim(($student->bio ? $student->bio.' ' : '')
                .($student->major ? 'Studying '.$student->major.' at '.$student->university.'. ' : '')
                .($count > 0 ? 'Completed '.$count.' real '.Str::plural('task', $count).' for companies on TaskBridge.' : 'Looking for my first real tasks on TaskBridge.'));

            $handle = Str::slug($student->first_name.'-'.$student->last_name);

            Portfolio::forceCreate([
                'student_id' => $student->id,
                'headline' => self::HEADLINES[$student->major] ?? 'Student on TaskBridge',
                'professional_summary' => $summary,
                'skills' => $skillIds,
                'completed_projects' => $projects,
                'links' => [
                    ['label' => 'LinkedIn', 'url' => 'https://www.linkedin.com/in/'.$handle],
                    ['label' => 'GitHub', 'url' => 'https://github.com/'.$handle],
                ],
                'created_at' => $student->created_at->copy()->addDay(),
                'updated_at' => ($completed->last()?->completed_at ?? $student->created_at->copy()->addDay()),
            ]);

            // The address of the public portfolio page.
            if (! $student->portfolio_slug) {
                $student->forceFill(['portfolio_slug' => $handle.'-'.Str::lower(Str::random(4))])->save();
            }
        }
    }
}
