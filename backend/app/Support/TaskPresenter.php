<?php

namespace App\Support;

use App\Models\Task;
use App\Models\User;
use Carbon\Carbon;

/**
 * Turns a task into the array the website needs.
 * Used by the public tasks page and the student pages, so they show the same fields.
 */
class TaskPresenter
{
    /** Short version, for cards and lists. */
    public static function card(Task $task): array
    {
        return [
            'id' => $task->id,
            'slug' => $task->slug,
            'title' => $task->title,
            'summary' => \Illuminate\Support\Str::limit(strtok((string) $task->description, "\n"), 160),
            'category' => $task->category?->name,
            'category_id' => $task->category_id,
            'company_id' => $task->company_id,
            'company_name' => $task->company?->company_name,
            'company_logo_url' => $task->company?->logoUrl(),
            'budget' => $task->budget,
            'deadline' => $task->deadline?->toDateString(),
            'estimated_days' => $task->estimated_days,
            'skills' => array_values(array_unique(array_merge($task->skillNames(), $task->programming_languages ?? []))),
            'status' => $task->status,
            'status_label' => $task->statusLabel(),
            'created_at' => $task->created_at?->toIso8601String(),
        ];
    }

    /** Everything about the task (the public page and the student's task page). */
    public static function details(Task $task): array
    {
        return array_merge(self::card($task), [
            'description' => $task->description,
            'requirements' => $task->requirements,
            'expected_deliverables' => $task->expected_deliverables,
            'required_skills' => $task->skillNames(),
            'required_tools' => $task->required_tools ?? [],
            'programming_languages' => $task->programming_languages ?? [],
            'workflow_instructions' => $task->workflow_instructions,
            'coding_example' => $task->coding_example,
            'company' => $task->company ? [
                'name' => $task->company->company_name,
                'industry' => $task->company->company_industry,
                'website' => $task->company->company_website,
                'description' => $task->company->company_description,
                'logo_url' => $task->company->logoUrl(),
            ] : null,
            'applications_count' => $task->applications()->count(),
        ]);
    }

    /**
     * How much time is left until the end of the deadline day.
     * "urgent" = less than 24 hours, "overdue" = the deadline passed.
     */
    public static function timeLeft(Task $task): array
    {
        if (! $task->deadline) {
            return ['hours_left' => null, 'state' => 'none'];
        }

        $end = Carbon::parse($task->deadline)->endOfDay();
        $hours = (int) floor(now()->diffInMinutes($end, false) / 60);

        $state = 'ok';
        if ($hours < 0) {
            $state = 'overdue';
        } elseif ($hours < 24) {
            $state = 'urgent';
        }

        return ['hours_left' => $hours, 'state' => $state, 'ends_at' => $end->toIso8601String()];
    }

    /** The student's information that goes with an application. */
    public static function student(User $student): array
    {
        return [
            'id' => $student->id,
            'name' => $student->fullName(),
            'email' => $student->email,
            'phone' => $student->phone,
            'university' => $student->university,
            'major' => $student->major,
            'graduation_year' => $student->graduation_year,
            'avatar_url' => $student->avatarUrl(),
        ];
    }
}
