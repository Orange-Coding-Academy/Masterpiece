<?php

namespace App\Support;

use App\Models\Training;
use Illuminate\Support\Str;

/**
 * Turns a training into the array the website needs (public page, student and company pages).
 */
class TrainingPresenter
{
    /** Short version, for cards and lists. */
    public static function card(Training $training): array
    {
        $taken = $training->taken_seats ?? $training->takenSeats();

        return [
            'id' => $training->id,
            'slug' => $training->slug,
            'title' => $training->title,
            'summary' => Str::limit(strtok((string) $training->description, "\n"), 160),
            'category' => $training->category?->name,
            'category_id' => $training->category_id,
            'company_name' => $training->company?->company_name,
            'company_logo_url' => $training->company?->logoUrl(),
            'mode' => $training->mode,
            'mode_label' => $training->modeLabel(),
            'location' => $training->location,
            'duration_weeks' => $training->duration_weeks,
            'start_date' => $training->start_date?->toDateString(),
            'deadline' => $training->deadline?->toDateString(),
            'seats' => $training->seats,
            'seats_left' => max(0, $training->seats - $taken),
            'skills' => $training->skills ?? [],
            'status' => $training->status,
            'created_at' => $training->created_at?->toIso8601String(),
        ];
    }

    /** Everything about the training. */
    public static function details(Training $training): array
    {
        return array_merge(self::card($training), [
            'description' => $training->description,
            'what_you_will_learn' => $training->what_you_will_learn,
            'requirements' => $training->requirements,
            'company' => $training->company ? [
                'name' => $training->company->company_name,
                'industry' => $training->company->company_industry,
                'website' => $training->company->company_website,
                'description' => $training->company->company_description,
                'logo_url' => $training->company->logoUrl(),
            ] : null,
        ]);
    }
}
