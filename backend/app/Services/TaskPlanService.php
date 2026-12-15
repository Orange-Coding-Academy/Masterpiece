<?php

namespace App\Services;

use App\Models\Task;
use Carbon\Carbon;
use RuntimeException;

/**
 * "Analyze" button in the student's task page.
 * The AI reads the whole task and writes a plan: how to start, the steps,
 * and a schedule split by days (or by hours when the deadline is close).
 * The plan is saved in tasks.student_plan and the website turns it into a PDF.
 */
class TaskPlanService
{
    public function __construct(private GeminiClient $gemini)
    {
    }

    public function makePlan(Task $task): array
    {
        if (! $this->gemini->isConfigured()) {
            throw new RuntimeException('The AI is not set up yet. Ask the admin to add GEMINI_API_KEY to the backend .env file.');
        }

        // Time left until the end of the deadline day.
        $end = Carbon::parse($task->deadline)->endOfDay();
        $hoursLeft = max(1, (int) now()->diffInHours($end, false));
        $unit = $hoursLeft <= 48 ? 'hours' : 'days';
        $amount = $unit === 'hours' ? $hoursLeft : (int) ceil($hoursLeft / 24);

        $skills = implode(', ', $task->skillNames());
        $tools = implode(', ', $task->required_tools ?? []);
        $languages = implode(', ', $task->programming_languages ?? []);

        $prompt = <<<PROMPT
You are a friendly mentor for a university student who got a paid task.
Read the whole task and write a clear plan the student can follow.
The student has {$amount} {$unit} until the deadline. Split the work into a schedule by {$unit}.
Use simple English.

TASK: {$task->title}
COMPANY: {$task->company?->company_name}
DESCRIPTION: {$task->description}
REQUIREMENTS: {$task->requirements}
EXPECTED DELIVERABLES: {$task->expected_deliverables}
SKILLS: {$skills}
TOOLS: {$tools}
PROGRAMMING LANGUAGES: {$languages}
WORKFLOW INSTRUCTIONS: {$task->workflow_instructions}
CODING EXAMPLE: {$task->coding_example}
CHANGES ASKED BY THE COMPANY (if any): {$task->revision_feedback}

Answer with JSON only:
{
  "overview": "2-3 sentences: what the task is really about",
  "how_to_start": ["first thing to do", "..."],
  "steps": [{"title": "short step name", "details": "what to do in this step"}],
  "schedule": [{"label": "Day 1" or "Hours 1-3", "focus": "main goal", "tasks": ["...", "..."]}],
  "checklist": ["things to check before sending the work"],
  "tips": ["useful advice"]
}
PROMPT;

        $answer = $this->gemini->askForJson([['text' => $prompt]], 0.4);

        $plan = [
            'overview' => (string) ($answer['overview'] ?? ''),
            'how_to_start' => $this->texts($answer['how_to_start'] ?? []),
            'steps' => [],
            'schedule' => [],
            'checklist' => $this->texts($answer['checklist'] ?? []),
            'tips' => $this->texts($answer['tips'] ?? []),
            'time_left' => $amount.' '.$unit,
            'generated_at' => now()->toIso8601String(),
        ];

        foreach ((array) ($answer['steps'] ?? []) as $step) {
            if (is_array($step) && ! empty($step['title'])) {
                $plan['steps'][] = ['title' => (string) $step['title'], 'details' => (string) ($step['details'] ?? '')];
            }
        }
        foreach ((array) ($answer['schedule'] ?? []) as $item) {
            if (is_array($item) && ! empty($item['label'])) {
                $plan['schedule'][] = [
                    'label' => (string) $item['label'],
                    'focus' => (string) ($item['focus'] ?? ''),
                    'tasks' => $this->texts($item['tasks'] ?? []),
                ];
            }
        }

        if (! $plan['overview'] && ! $plan['steps']) {
            throw new RuntimeException('The AI answer could not be read. Please try again.');
        }

        $task->update(['student_plan' => $plan]);

        return $plan;
    }

    private function texts($list): array
    {
        return array_values(array_filter(array_map('strval', (array) $list)));
    }
}
