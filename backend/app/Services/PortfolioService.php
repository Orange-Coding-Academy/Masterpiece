<?php

namespace App\Services;

use App\Models\Portfolio;
use App\Models\Skill;
use App\Models\Task;
use App\Models\Training;
use App\Models\User;
use Illuminate\Support\Str;

/**
 * The student portfolio.
 *
 * Every time a task becomes "completed", addCompletedTask() runs:
 *  - the task is added to the portfolio as a project
 *  - the skills of the task are added to the student's skills
 *  - the AI writes the project description and updates the headline and the summary
 *    (if the AI is not set up, simple texts are made from the task information)
 */
class PortfolioService
{
    public function __construct(private GeminiClient $gemini)
    {
    }

    /** The student's portfolio. It is created the first time. */
    public function forStudent(User $student): Portfolio
    {
        $portfolio = Portfolio::firstOrCreate(
            ['student_id' => $student->id],
            [
                'headline' => $student->major ? $student->major.' student' : 'Student on TaskBridge',
                'professional_summary' => $student->bio,
                'skills' => [],
                'completed_projects' => [],
                'links' => [],
            ]
        );

        $this->makeSlug($student);

        return $portfolio;
    }

    /** The address of the public portfolio page, e.g. /portfolio/sara-ali-k3f9 */
    public function makeSlug(User $student): string
    {
        if (! $student->portfolio_slug) {
            $student->portfolio_slug = Str::slug($student->fullName()).'-'.Str::lower(Str::random(4));
            $student->save();
        }

        return $student->portfolio_slug;
    }

    /** The skill names of a student, e.g. ['Figma', 'Laravel']. */
    public function skillNames(User $student): array
    {
        $portfolio = $student->portfolio;

        return array_column(Skill::resolve($portfolio?->skills ?? []), 'name');
    }

    public function addCompletedTask(User $student, Task $task): Portfolio
    {
        $portfolio = $this->forStudent($student);
        $projects = $portfolio->completed_projects ?? [];

        // The task is already in the portfolio.
        foreach ($projects as $project) {
            if (($project['task_id'] ?? null) === $task->id) {
                return $portfolio;
            }
        }

        $oldSkills = array_column(Skill::resolve($portfolio->skills ?? []), 'name');
        $taskSkills = array_merge($task->skillNames(), $task->programming_languages ?? [], $task->required_tools ?? []);

        // 1) Simple texts (used when the AI is not available)
        $result = [
            'headline' => $portfolio->headline,
            'professional_summary' => $portfolio->professional_summary,
            'project_description' => Str::limit(strtok((string) $task->description, "\n"), 220),
            'project_outcome' => 'Delivered and approved by '.($task->company?->company_name ?? 'the company').'.',
            'skills_used' => $taskSkills,
        ];

        // 2) Better texts from the AI
        if ($this->gemini->isConfigured()) {
            try {
                $answer = $this->gemini->askForJson([['text' => $this->buildPrompt($student, $portfolio, $task, $oldSkills)]], 0.4);
                foreach (['headline', 'professional_summary', 'project_description', 'project_outcome'] as $key) {
                    if (! empty($answer[$key]) && is_string($answer[$key])) {
                        $result[$key] = $answer[$key];
                    }
                }
                if (! empty($answer['skills_used']) && is_array($answer['skills_used'])) {
                    $result['skills_used'] = array_map('strval', $answer['skills_used']);
                }
            } catch (\Throwable $e) {
                // keep the simple texts
            }
        }

        $projects[] = [
            'task_id' => $task->id,
            'title' => $task->title,
            'company' => $task->company?->company_name,
            'category' => $task->category?->name,
            'description' => $result['project_description'],
            'outcome' => $result['project_outcome'],
            'skills' => array_values(array_unique($result['skills_used'])),
            'year' => (int) now()->format('Y'),
            'completed_at' => now()->toDateString(),
        ];

        // Add the new skills (names) to the old ones, without repeating.
        $allSkills = $oldSkills;
        foreach ($result['skills_used'] as $skill) {
            if (! in_array(strtolower($skill), array_map('strtolower', $allSkills), true)) {
                $allSkills[] = $skill;
            }
        }

        $portfolio->update([
            'headline' => Str::limit((string) $result['headline'], 250),
            'professional_summary' => $result['professional_summary'],
            'completed_projects' => $projects,
            'skills' => $allSkills,
        ]);

        return $portfolio;
    }

    /**
     * A finished training goes into the portfolio, with its skills.
     * No AI is needed: the texts are made from the training's own information.
     */
    public function addTraining(User $student, Training $training): Portfolio
    {
        $portfolio = $this->forStudent($student);
        $projects = $portfolio->completed_projects ?? [];

        foreach ($projects as $project) {
            if (($project['training_id'] ?? null) === $training->id) {
                return $portfolio;
            }
        }

        $company = $training->company?->company_name ?? 'a company';
        $projects[] = [
            'type' => 'training',
            'training_id' => $training->id,
            'title' => $training->title,
            'company' => $training->company?->company_name,
            'category' => 'Training',
            'description' => Str::limit(strtok((string) ($training->what_you_will_learn ?: $training->description), "\n"), 220),
            'outcome' => 'Completed a '.$training->duration_weeks.'-week '.strtolower($training->modeLabel()).' training at '.$company.'.',
            'skills' => array_values($training->skills ?? []),
            'year' => (int) now()->format('Y'),
            'completed_at' => now()->toDateString(),
        ];

        // Add the training skills to the portfolio skills, without repeating.
        $allSkills = array_column(Skill::resolve($portfolio->skills ?? []), 'name');
        foreach ($training->skills ?? [] as $skill) {
            if (! in_array(strtolower($skill), array_map('strtolower', $allSkills), true)) {
                $allSkills[] = $skill;
            }
        }

        $portfolio->update([
            'completed_projects' => $projects,
            'skills' => $allSkills,
        ]);

        return $portfolio;
    }

    private function buildPrompt(User $student, Portfolio $portfolio, Task $task, array $skills): string
    {
        $skillText = implode(', ', $skills) ?: 'none yet';
        $taskSkills = implode(', ', array_merge($task->skillNames(), $task->programming_languages ?? [], $task->required_tools ?? []));
        $projectCount = count($portfolio->completed_projects ?? []);

        return <<<PROMPT
You write short, professional portfolios for university students.
The student just completed a paid task. Update the portfolio.

STUDENT: {$student->fullName()}
UNIVERSITY: {$student->university}
MAJOR: {$student->major}
CURRENT HEADLINE: {$portfolio->headline}
CURRENT SUMMARY: {$portfolio->professional_summary}
CURRENT SKILLS: {$skillText}
PROJECTS BEFORE THIS ONE: {$projectCount}

COMPLETED TASK: {$task->title}
COMPANY: {$task->company?->company_name}
TASK DESCRIPTION: {$task->description}
REQUIREMENTS: {$task->requirements}
SKILLS OF THE TASK: {$taskSkills}
WHAT THE STUDENT DELIVERED: {$task->submission_description}

Answer with JSON only:
{
  "headline": "one short line, max 12 words, e.g. 'Front-end developer building fast React interfaces'",
  "professional_summary": "3 sentences in first person about the student's experience so far",
  "project_description": "2 sentences about what the student did in this task",
  "project_outcome": "1 sentence about the result for the company",
  "skills_used": ["skill", "skill"]
}
PROMPT;
    }

    /** The portfolio as an array for the API and the website. */
    public function toArray(User $student): array
    {
        $portfolio = $this->forStudent($student);

        $projects = [];
        foreach ($portfolio->completed_projects ?? [] as $project) {
            if (! is_array($project)) {
                continue;
            }
            $projects[] = [
                'type' => $project['type'] ?? 'task',
                'task_id' => $project['task_id'] ?? null,
                'training_id' => $project['training_id'] ?? null,
                'title' => $project['title'] ?? '',
                'company' => $project['company'] ?? null,
                'category' => $project['category'] ?? null,
                'description' => $project['description'] ?? '',
                'outcome' => $project['outcome'] ?? null,
                'skills' => $project['skills'] ?? [],
                'year' => $project['year'] ?? null,
            ];
        }

        return [
            'student' => [
                'name' => $student->fullName(),
                'email' => $student->email,
                'university' => $student->university,
                'major' => $student->major,
                'graduation_year' => $student->graduation_year,
                'avatar_url' => $student->avatarUrl(),
            ],
            'headline' => $portfolio->headline,
            'professional_summary' => $portfolio->professional_summary,
            'skills' => $this->skillNames($student->fresh('portfolio')),
            'projects' => array_reverse($projects), // newest first
            'links' => $portfolio->links ?? [],
            'slug' => $student->portfolio_slug,
            'public_url' => rtrim(config('taskbridge.frontend_url'), '/').'/portfolio/'.$student->portfolio_slug,
            'updated_at' => optional($portfolio->updated_at)->toIso8601String(),
        ];
    }
}
