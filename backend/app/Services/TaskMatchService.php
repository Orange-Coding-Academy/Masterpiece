<?php

namespace App\Services;

use App\Models\Application;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * Finds the 3 open tasks that match a student best.
 *
 * The AI compares the student's skills, major, bio and portfolio projects with the
 * requirements of every open task. If the AI is not set up (or fails), we count
 * how many of the student's skills appear in each task instead.
 *
 * The answer is saved for 6 hours, so the free AI is not asked on every page visit.
 */
class TaskMatchService
{
    public function __construct(private GeminiClient $gemini, private PortfolioService $portfolios)
    {
    }

    /**
     * @return array<int, array{task: Task, match: int, reason: string}>
     */
    public function recommend(User $student, int $limit = 3): array
    {
        // Open tasks the student has not applied to yet.
        $appliedTaskIds = Application::where('student_id', $student->id)->pluck('task_id');
        $tasks = Task::with(['company', 'category'])
            ->where('status', 'open')
            ->whereDate('deadline', '>=', now()->toDateString())
            ->whereNotIn('id', $appliedTaskIds)
            ->latest()
            ->take(40)
            ->get();

        if ($tasks->isEmpty()) {
            return [];
        }

        $skills = $this->portfolios->skillNames($student);

        // 1) Score every task by the skills it shares with the student.
        $scored = [];
        foreach ($tasks as $task) {
            $scored[$task->id] = $this->skillScore($task, $skills, $student);
        }
        arsort($scored);

        // 2) Ask the AI (saved for 6 hours).
        $cacheKey = 'task-match:'.$student->id.':'.md5($tasks->pluck('updated_at')->implode(',').implode(',', $skills).$student->updated_at);
        $aiPicks = Cache::remember($cacheKey, now()->addHours(6), function () use ($student, $skills, $tasks) {
            return $this->askAi($student, $skills, $tasks);
        });

        $results = [];
        foreach ($aiPicks as $pick) {
            $task = $tasks->firstWhere('id', $pick['task_id']);
            if ($task && count($results) < $limit) {
                $results[] = ['task' => $task, 'match' => $pick['match'], 'reason' => $pick['reason'], 'source' => 'ai'];
            }
        }

        // 3) Not enough AI picks: use the skill score.
        foreach ($scored as $taskId => $score) {
            if (count($results) >= $limit) {
                break;
            }
            $already = array_filter($results, fn ($r) => $r['task']->id === $taskId);
            if (! $already) {
                $task = $tasks->firstWhere('id', $taskId);
                $results[] = [
                    'task' => $task,
                    'match' => $score,
                    'reason' => $score > 0 ? 'Shares skills with your profile.' : 'A new task you might like.',
                    'source' => 'skills',
                ];
            }
        }

        return $results;
    }

    /** 0-100: how many of the task's skills the student has. */
    private function skillScore(Task $task, array $studentSkills, User $student): int
    {
        $taskWords = array_map('strtolower', array_merge(
            $task->skillNames(),
            $task->programming_languages ?? [],
            $task->required_tools ?? []
        ));
        if (! $taskWords) {
            return 20;
        }

        $mine = array_map('strtolower', $studentSkills);
        $major = strtolower((string) $student->major);
        $found = 0;
        foreach ($taskWords as $word) {
            if (in_array($word, $mine, true) || ($major && str_contains($major, $word))) {
                $found++;
            }
        }

        return (int) round($found / count($taskWords) * 100);
    }

    /** Returns [['task_id' => 5, 'match' => 90, 'reason' => '...'], ...] or [] when the AI is not available. */
    private function askAi(User $student, array $skills, $tasks): array
    {
        if (! $this->gemini->isConfigured()) {
            return [];
        }

        $portfolio = $student->portfolio;
        $projects = collect($portfolio?->completed_projects ?? [])->pluck('title')->filter()->implode('; ');

        $list = '';
        foreach ($tasks as $task) {
            $taskSkills = implode(', ', array_merge($task->skillNames(), $task->programming_languages ?? [], $task->required_tools ?? []));
            $list .= "- ID {$task->id}: {$task->title} | category: {$task->category?->name} | skills: {$taskSkills} | requirements: "
                .str_replace("\n", ' ', (string) $task->requirements)."\n";
        }

        $prompt = 'You match university students with small paid tasks.'."\n"
            .'STUDENT SKILLS: '.(implode(', ', $skills) ?: 'none listed')."\n"
            .'MAJOR: '.$student->major."\n"
            .'UNIVERSITY: '.$student->university."\n"
            .'BIO: '.$student->bio."\n"
            .'PORTFOLIO SUMMARY: '.$portfolio?->professional_summary."\n"
            .'PAST PROJECTS: '.$projects."\n\n"
            ."OPEN TASKS:\n".$list."\n"
            .'Pick the 3 tasks that fit this student best. Answer with JSON only: '
            .'{"matches": [{"task_id": number, "match": number 0-100, "reason": "one short sentence for the student"}]}';

        try {
            $answer = $this->gemini->askForJson([['text' => $prompt]]);
        } catch (\Throwable $e) {
            return [];
        }

        $picks = [];
        foreach ($answer['matches'] ?? [] as $match) {
            if (isset($match['task_id'])) {
                $picks[] = [
                    'task_id' => (int) $match['task_id'],
                    'match' => max(0, min(100, (int) ($match['match'] ?? 0))),
                    'reason' => (string) ($match['reason'] ?? ''),
                ];
            }
        }

        return $picks;
    }
}
