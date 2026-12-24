<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Training;
use App\Models\TrainingApplication;
use App\Models\User;
use App\Notifications\TaskBridgeNotification;
use App\Services\PortfolioService;
use Illuminate\Database\Seeder;

/**
 * Training opportunities from the companies, and students who applied.
 * Students apply to trainings that fit their major, like with the tasks.
 * Finished trainings are added to the student's portfolio.
 */
class TrainingSeeder extends Seeder
{
    /** Which majors fit each category (the same idea as the tasks). */
    private const MAJORS_FOR_CATEGORY = [
        'web-development' => ['Computer Science', 'Software Engineering', 'Computer Information Systems'],
        'mobile-development' => ['Software Engineering', 'Computer Science', 'Computer Information Systems'],
        'uiux-design' => ['Graphic Design', 'Multimedia Technology', 'Software Engineering'],
        'graphic-design' => ['Graphic Design', 'Multimedia Technology'],
        'video-editing' => ['Multimedia Technology', 'Graphic Design'],
        'data-analysis' => ['Data Science', 'Computer Information Systems', 'Industrial Engineering'],
        'business-research' => ['Business Administration', 'Industrial Engineering', 'Marketing'],
        'digital-marketing' => ['Marketing', 'Business Administration'],
        'content-writing' => ['English Language and Literature', 'Marketing'],
        'translation' => ['English Language and Literature'],
    ];

    /**
     * [company, category slug, title, mode, city, weeks, seats, skills, plan]
     * plan: open = still taking students, closed = finished (some students completed it)
     */
    private const TRAININGS = [
        ['Nabd Digital', 'web-development', 'Front-end Developer Internship', 'hybrid', 'Amman', 8, 3, ['React', 'JavaScript', 'CSS', 'Git'], 'open'],
        ['Petra Code Studio', 'web-development', 'Laravel Back-end Training', 'onsite', 'Amman', 10, 2, ['Laravel', 'PHP', 'MySQL', 'REST APIs'], 'open'],
        ['Petra Code Studio', 'mobile-development', 'Flutter Mobile Apps Bootcamp', 'remote', null, 6, 4, ['Flutter', 'Dart', 'Firebase'], 'open'],
        ['Qamar Creative', 'uiux-design', 'UI/UX Design Internship', 'hybrid', 'Amman', 8, 2, ['Figma', 'User Research', 'Prototyping'], 'open'],
        ['Qamar Creative', 'graphic-design', 'Brand Design Studio Training', 'onsite', 'Amman', 6, 2, ['Adobe Illustrator', 'Branding', 'Typography'], 'closed'],
        ['Wadi Analytics', 'data-analysis', 'Junior Data Analyst Training', 'remote', null, 12, 3, ['Python', 'SQL', 'Power BI', 'Excel'], 'open'],
        ['Wadi Analytics', 'data-analysis', 'Dashboards with Power BI', 'remote', null, 4, 5, ['Power BI', 'Excel', 'Data Analysis'], 'closed'],
        ['Zaytoon Media', 'digital-marketing', 'Social Media Marketing Internship', 'hybrid', 'Amman', 8, 3, ['Social Media Marketing', 'Copywriting', 'Canva'], 'open'],
        ['Zaytoon Media', 'video-editing', 'Video Editing for Reels', 'onsite', 'Amman', 4, 2, ['Video Editing', 'Motion Graphics', 'Premiere Pro'], 'open'],
        ['Naseej Pay', 'web-development', 'QA and Software Testing Training', 'onsite', 'Amman', 6, 2, ['Testing', 'JavaScript', 'Bug Reports'], 'closed'],
        ['Sanad Learning', 'content-writing', 'Educational Content Writing Training', 'remote', null, 6, 3, ['Content Writing', 'Copywriting', 'Research'], 'open'],
        ['Dar Al Kalima', 'translation', 'Arabic–English Translation Internship', 'hybrid', 'Amman', 8, 2, ['Arabic–English Translation', 'Proofreading'], 'open'],
        ['Jasmine Market', 'business-research', 'E-commerce Market Research Training', 'onsite', 'Irbid', 4, 2, ['Market Research', 'Excel', 'Google Analytics'], 'open'],
        ['Aqaba Shores Travel', 'digital-marketing', 'Tourism Marketing Internship', 'onsite', 'Aqaba', 10, 2, ['Social Media Marketing', 'SEO', 'Content Writing'], 'closed'],
    ];

    public function run(): void
    {
        if (Training::exists()) {
            return;
        }

        $portfolios = app(PortfolioService::class);
        $students = User::members()->where('status', 'active')->orderBy('id')->get();
        $categories = Category::pluck('id', 'slug');
        $companies = User::companies()->get()->keyBy('company_name');
        $picked = []; // how many trainings each student applied to

        foreach (self::TRAININGS as $i => [$companyName, $categorySlug, $title, $mode, $city, $weeks, $seats, $skills, $plan]) {
            $company = $companies[$companyName] ?? null;
            if (! $company) {
                continue;
            }

            $created = now()->subDays($plan === 'open' ? 3 + $i * 2 : 70 + $i * 3)->setTime(10, 0);
            $training = Training::forceCreate([
                'company_id' => $company->id,
                'category_id' => $categories[$categorySlug] ?? null,
                'title' => $title,
                'slug' => Training::makeSlug($title),
                'description' => $this->description($title, $companyName, $weeks, $mode),
                'what_you_will_learn' => $this->learn($skills),
                'requirements' => "A student or a fresh graduate.\nBasic knowledge of ".implode(', ', array_slice($skills, 0, 2)).".\nAble to attend ".($mode === 'remote' ? 'online meetings twice a week' : 'the office '.($mode === 'hybrid' ? '3 days a week' : 'every work day')).'.',
                'skills' => $skills,
                'mode' => $mode,
                'location' => $city,
                'duration_weeks' => $weeks,
                'start_date' => $plan === 'open' ? now()->addDays(14 + $i)->toDateString() : $created->copy()->addDays(20)->toDateString(),
                'deadline' => $plan === 'open' ? now()->addDays(6 + $i)->toDateString() : $created->copy()->addDays(14)->toDateString(),
                'seats' => $seats,
                'status' => $plan === 'open' ? 'open' : 'closed',
                'created_at' => $created,
                'updated_at' => $created,
            ]);

            // Students whose major fits, the ones with fewer trainings first.
            $majors = self::MAJORS_FOR_CATEGORY[$categorySlug] ?? [];
            $fitting = $students->filter(fn ($s) => in_array($s->major, $majors, true))
                ->sortBy(fn ($s) => [$picked[$s->id] ?? 0, $s->id])
                ->values();

            $count = min($fitting->count(), $plan === 'open' ? 3 + $i % 3 : $seats + 2);
            for ($k = 0; $k < $count; $k++) {
                $student = $fitting[$k];
                $picked[$student->id] = ($picked[$student->id] ?? 0) + 1;

                // Open trainings: the first student is accepted, the rest wait.
                // Finished trainings: the first ones completed it, the others were not selected.
                if ($plan === 'open') {
                    $status = $k === 0 && $i % 2 === 0 ? 'accepted' : 'pending';
                } else {
                    $status = $k < $seats ? 'completed' : 'rejected';
                }

                $appliedAt = $created->copy()->addHours(5 + $k * 9);
                $application = TrainingApplication::forceCreate([
                    'training_id' => $training->id,
                    'student_id' => $student->id,
                    'cover_letter' => "I am studying {$student->major} at {$student->university} and I want to grow my skills in ".implode(' and ', array_slice($skills, 0, 2)).". This training fits what I want to do after graduation, and I can commit to the full {$weeks} weeks.",
                    'links' => ['https://github.com/'.strtolower($student->first_name).'-'.strtolower($student->last_name)],
                    'status' => $status,
                    'company_note' => match ($status) {
                        'accepted' => 'Welcome! We will email you the first-day details.',
                        'completed' => 'Great work during the training. Well done!',
                        'rejected' => 'Thank you for applying. The seats are full this time.',
                        default => null,
                    },
                    'completed_at' => $status === 'completed' ? $created->copy()->addWeeks($weeks)->addDays(20) : null,
                    'created_at' => $appliedAt,
                    'updated_at' => $appliedAt,
                ]);

                if ($status === 'completed') {
                    $portfolios->addTraining($student, $training);
                }
                $this->notify($student, $company, $training, $application);
            }
        }
    }

    private function notify(User $student, User $company, Training $training, TrainingApplication $application): void
    {
        $send = function (User $user, string $kind, string $title, string $message, string $link, $when) {
            $user->notify(new TaskBridgeNotification($kind, $title, $message, $link));
            $user->notifications()->latest('created_at')->first()?->forceFill([
                'created_at' => $when,
                'updated_at' => $when,
                'read_at' => $when->lt(now()->subDays(3)) ? $when : null,
            ])->save();
        };

        $applied = $application->created_at;
        $send($company, 'new_training_application', 'New training application',
            $student->fullName().' applied for the training "'.$training->title.'".', '/company/trainings?view='.$training->id, $applied);

        $answered = $applied->copy()->addDay()->min(now()->subHour());
        match ($application->status) {
            'accepted' => $send($student, 'training_accepted', 'Training application accepted',
                $company->company_name.' accepted you for the training "'.$training->title.'". Contact them at '.$company->email.'.', '/member/applications?type=trainings', $answered),
            'rejected' => $send($student, 'training_rejected', 'Training application not selected',
                'Your application for the training "'.$training->title.'" was not selected.', '/member/applications?type=trainings', $answered),
            'completed' => $send($student, 'training_completed', 'Training completed',
                'You finished the training "'.$training->title.'". It was added to your portfolio.', '/member/portfolio', $application->completed_at),
            default => null,
        };
    }

    private function description(string $title, string $company, int $weeks, string $mode): string
    {
        $where = ['onsite' => 'at our office', 'remote' => 'online', 'hybrid' => 'partly at our office and partly online'][$mode];

        return "{$company} is opening the \"{$title}\" for students and fresh graduates.\n"
            ."For {$weeks} weeks you will work {$where} with our team on real projects, with a mentor who reviews your work every week.\n"
            .'At the end you get a training certificate and a reference from the team.';
    }

    private function learn(array $skills): string
    {
        $lines = array_map(fn ($s) => 'Use '.$s.' in real projects', array_slice($skills, 0, 3));
        $lines[] = 'Work in a team and present your work';

        return implode("\n", $lines);
    }
}
