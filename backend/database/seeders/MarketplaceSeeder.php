<?php

namespace Database\Seeders;

use App\Models\Application;
use App\Models\Category;
use App\Models\Payment;
use App\Models\Skill;
use App\Models\Task;
use App\Models\User;
use App\Services\CommissionCalculator;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Tasks, applications and payments are seeded together so that they stay logically
 * consistent:
 *  - only active, approved companies publish tasks
 *  - assigned students always have an accepted application on that task
 *  - completed tasks get exactly one payment with amounts from the commission rules
 *  - no student applies twice to the same task
 */
class MarketplaceSeeder extends Seeder
{
    /** [category slug, title, skills, tools, languages, min budget, max budget] */
    private const TEMPLATES = [
        ['web-development', 'Build a responsive landing page for a product launch', ['HTML', 'CSS', 'JavaScript'], ['VS Code', 'Git'], ['HTML', 'CSS', 'JavaScript'], 60, 180],
        ['web-development', 'Develop a Laravel REST API for a booking module', ['PHP', 'Laravel', 'MySQL'], ['Postman', 'Git'], ['PHP'], 120, 350],
        ['web-development', 'Fix layout bugs on a WordPress company site', ['WordPress', 'CSS'], ['WordPress'], ['CSS', 'PHP'], 25, 45],
        ['web-development', 'Create an admin table with search and filters', ['JavaScript', 'HTML', 'CSS'], ['VS Code'], ['JavaScript'], 50, 120],
        ['web-development', 'Integrate a contact form with email notifications', ['PHP', 'Laravel'], ['Mailtrap'], ['PHP'], 30, 60],
        ['mobile-development', 'Design and build a Flutter onboarding flow', ['Flutter', 'UI Design'], ['Android Studio', 'Figma'], ['Dart'], 150, 300],
        ['mobile-development', 'Add push-notification screens to a mobile app', ['Flutter'], ['Firebase Console'], ['Dart'], 90, 200],
        ['uiux-design', 'Design a mobile application for a food delivery startup', ['Figma', 'UI Design', 'UX Design'], ['Figma'], [], 120, 260],
        ['uiux-design', 'Run a usability review of a checkout flow', ['UX Design'], ['Maze', 'Google Forms'], [], 50, 110],
        ['uiux-design', 'Create a component library in Figma', ['Figma', 'UI Design'], ['Figma'], [], 80, 200],
        ['graphic-design', 'Design a brand identity for a coffee shop', ['Adobe Illustrator', 'Adobe Photoshop'], ['Illustrator'], [], 70, 160],
        ['graphic-design', 'Create 10 social media post templates', ['Canva', 'Adobe Photoshop'], ['Canva'], [], 20, 45],
        ['graphic-design', 'Design a one-page event flyer', ['Adobe Illustrator'], ['Illustrator'], [], 15, 40],
        ['digital-marketing', 'Create a marketing campaign for Ramadan offers', ['Social Media Marketing', 'Copywriting'], ['Meta Business Suite'], [], 80, 180],
        ['digital-marketing', 'Perform an SEO audit for an e-commerce store', ['SEO', 'Google Analytics'], ['Google Search Console'], [], 60, 140],
        ['digital-marketing', 'Set up an email newsletter sequence', ['Email Marketing', 'Copywriting'], ['Mailchimp'], [], 40, 90],
        ['content-writing', 'Write five blog articles about personal finance', ['Content Writing', 'SEO'], ['Google Docs'], [], 40, 100],
        ['content-writing', 'Write product descriptions for 30 items', ['Copywriting'], ['Google Sheets'], [], 25, 49],
        ['content-writing', 'Draft website copy for a clinic', ['Copywriting', 'Content Writing'], ['Google Docs'], [], 45, 95],
        ['data-analysis', 'Analyze business data and build a sales dashboard', ['Data Analysis', 'Power BI', 'Excel'], ['Power BI'], [], 100, 250],
        ['data-analysis', 'Clean and summarize a customer survey dataset', ['Excel', 'Data Analysis'], ['Excel'], ['Python'], 30, 70],
        ['data-analysis', 'Build a Python script to merge monthly reports', ['Python', 'Excel'], ['Jupyter'], ['Python'], 50, 120],
        ['video-editing', 'Edit a 60-second promotional video', ['Video Editing', 'Motion Graphics'], ['Premiere Pro'], [], 50, 130],
        ['video-editing', 'Create animated captions for short reels', ['Motion Graphics'], ['After Effects'], [], 20, 45],
        ['translation', 'Translate a mobile app interface into Arabic', ['Arabic–English Translation'], ['Lokalise'], [], 35, 80],
        ['translation', 'Localize a tourism brochure from Arabic to English', ['Arabic–English Translation', 'Copywriting'], ['Google Docs'], [], 30, 60],
        ['business-research', 'Research competitors in the Jordanian fintech market', ['Data Analysis'], ['Google Sheets'], [], 60, 150],
        ['business-research', 'Prepare a market-size estimate for a new service', ['Data Analysis', 'Excel'], ['Excel'], [], 70, 160],
        ['web-development', 'Speed up page load times of a React storefront', ['React', 'JavaScript'], ['Lighthouse'], ['JavaScript'], 80, 200],
        ['uiux-design', 'Redesign the dashboard of a learning platform', ['Figma', 'UX Design'], ['Figma'], [], 100, 240],
    ];

    /** Which majors fit each category. Students get (and apply for) tasks that match what they study. */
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

    /** The students whose major fits the category (all students if none fit). */
    private function studentsFor(string $category, $students)
    {
        $majors = self::MAJORS_FOR_CATEGORY[$category] ?? [];
        $fitting = $students->filter(fn ($s) => in_array($s->major, $majors, true))->values();

        return $fitting->isNotEmpty() ? $fitting : $students;
    }

    /**
     * Status of each of the 60 tasks:
     * 3 draft, 15 open, 8 in progress, 5 under review, 2 changes requested,
     * 9 awaiting admin approval (the company paid), 16 completed (the student was paid), 2 cancelled.
     */
    private function statusPlan(): array
    {
        return array_merge(
            array_fill(0, 16, 'completed'),
            array_fill(0, 9, 'awaiting_admin_approval'),
            array_fill(0, 15, 'open'),
            array_fill(0, 8, 'in_progress'),
            array_fill(0, 5, 'under_review'),
            array_fill(0, 2, 'changes_requested'),
            array_fill(0, 3, 'draft'),
            array_fill(0, 2, 'cancelled'),
        );
    }

    public function run(): void
    {
        if (Task::exists()) {
            $this->command?->info('Tasks already exist — MarketplaceSeeder skipped to avoid duplicates.');

            return;
        }

        $companies = User::companies()->where('status', 'active')->where('approval_status', 'approved')->orderBy('id')->get();
        $students = User::members()->where('status', 'active')->orderBy('id')->get();
        $suspended = User::members()->where('status', 'suspended')->get();

        if ($companies->isEmpty() || $students->count() < 10) {
            $this->command?->warn('Not enough companies or members to seed the marketplace.');

            return;
        }

        $categories = Category::pluck('id', 'slug');
        $skills = Skill::pluck('id', 'name');
        $calculator = new CommissionCalculator;

        DB::transaction(function () use ($companies, $students, $suspended, $categories, $skills, $calculator) {
            $statuses = $this->statusPlan();
            $cursors = []; // the next student to use in each category
            $taskCount = []; // how many tasks each student already has

            foreach ($statuses as $i => $status) {
                $template = self::TEMPLATES[$i % count(self::TEMPLATES)];
                [$categorySlug, $title, $skillNames, $tools, $languages, $minBudget, $maxBudget] = $template;
                $company = $companies[$i % $companies->count()];

                // Completed work is older, open tasks are more recent.
                $daysAgo = match ($status) {
                    'completed', 'awaiting_admin_approval' => mt_rand(6, 172),
                    'open', 'draft' => mt_rand(1, 45),
                    default => mt_rand(10, 70),
                };
                $created = now()->subDays($daysAgo)->setTime(mt_rand(8, 19), mt_rand(0, 59));
                $created = $created->max($company->created_at->copy()->addDay());

                // A few budgets are set exactly on the commission boundary.
                $budget = match ($i) {
                    0 => 40, 1 => 50, 2 => 100, 3 => 49.99,
                    default => mt_rand($minBudget, $maxBudget),
                };

                $estimatedDays = mt_rand(2, 14);
                $assigned = null;
                if (in_array($status, ['in_progress', 'under_review', 'changes_requested', 'awaiting_admin_approval', 'completed'], true)) {
                    // The fitting student with the fewest tasks, so the work is shared out.
                    $fitting = $this->studentsFor($categorySlug, $students);
                    $start = $cursors[$categorySlug] ?? 0;
                    $assigned = $fitting->sortBy(fn ($s, $k) => [($taskCount[$s->id] ?? 0), ($k - $start + $fitting->count()) % $fitting->count()])->first();
                    $cursors[$categorySlug] = $start + 1;
                    $taskCount[$assigned->id] = ($taskCount[$assigned->id] ?? 0) + 1;
                }

                $task = Task::forceCreate([
                    'company_id' => $company->id,
                    'category_id' => $categories[$categorySlug] ?? null,
                    'assigned_student_id' => $assigned?->id,
                    'title' => $title,
                    'slug' => Str::slug($title).'-'.($i + 1),
                    'description' => $this->description($title, $company->company_name),
                    'requirements' => "- Solid knowledge of ".implode(', ', $skillNames)."\n- Clear communication and on-time delivery\n- Portfolio or previous coursework examples are a plus",
                    'expected_deliverables' => $this->deliverables($categorySlug),
                    'budget' => number_format($budget, 2, '.', ''),
                    // Open and active tasks get a deadline in the future, finished tasks keep an old one.
                    'deadline' => in_array($status, ['draft', 'open', 'in_progress', 'changes_requested', 'under_review'], true)
                        ? now()->addDays(mt_rand(1, 14))->toDateString()
                        : $created->copy()->addDays($estimatedDays + mt_rand(3, 10))->toDateString(),
                    'estimated_days' => $estimatedDays,
                    // Skill IDs (not names) inside the JSON array.
                    'required_skills' => collect($skillNames)->map(fn ($n) => $skills[$n] ?? null)->filter()->values()->all(),
                    'required_tools' => $tools,
                    'programming_languages' => $languages,
                    'workflow_instructions' => "1. Review the brief and ask questions in the first 24 hours.\n2. Share a first draft for feedback.\n3. Apply feedback and deliver final files.",
                    'coding_example' => $languages && in_array('PHP', $languages, true)
                        ? "Route::get('/api/bookings', [BookingController::class, 'index']);"
                        : null,
                    'submission_description' => in_array($status, ['under_review', 'changes_requested', 'awaiting_admin_approval', 'completed'], true)
                        ? 'Final files are shared in the attached folder together with a short walkthrough of the decisions made.'
                        : null,
                    'revision_feedback' => $status === 'changes_requested'
                        ? 'Great start. Please improve the mobile layout and align the colours with our brand guide.'
                        : null,
                    'status' => $status,
                    'created_at' => $created,
                    'submitted_at' => $assigned && $status !== 'in_progress' ? $created->copy()->addDays($estimatedDays)->min(now()->subHours(3)) : null,
                    'completed_at' => $status === 'completed' ? $created->copy()->addDays($estimatedDays + 3)->min(now()->subHour()) : null,
                    'updated_at' => $created->copy()->addDays($status === 'completed' ? $estimatedDays : 1),
                ]);

                $this->seedApplications($task, $assigned, $this->studentsFor($categorySlug, $students), $suspended, $status);

                // The company paid: "received" (waiting for the admin) or "paid" (the student got the money).
                if ($status === 'awaiting_admin_approval') {
                    $this->seedPayment($task, $assigned, 'received', $calculator);
                }
                if ($status === 'completed') {
                    $this->seedPayment($task, $assigned, 'paid', $calculator);
                }
            }
        });
    }

    private function seedApplications(Task $task, ?User $assigned, $students, $suspended, string $status): void
    {
        if (in_array($status, ['draft'], true)) {
            return; // drafts are not visible to students
        }

        $applicants = [];
        if ($assigned) {
            $applicants[$assigned->id] = 'accepted';
        }

        // Extra applicants (rejected when someone was selected, pending while open).
        $extra = match ($status) {
            'open' => mt_rand(1, 4),
            'cancelled' => 1,
            default => mt_rand(0, 2),
        };
        $pool = $students->shuffle()->concat($suspended->shuffle());
        foreach ($pool as $student) {
            if (count($applicants) >= $extra + ($assigned ? 1 : 0)) {
                break;
            }
            if (! isset($applicants[$student->id])) {
                $applicants[$student->id] = in_array($status, ['open'], true) ? 'pending' : 'rejected';
            }
        }

        $letters = [
            'I have completed similar coursework projects and would love to deliver this for your team.',
            'This task matches my skills well. I can share a first draft within three days.',
            'I am a recent graduate eager to gain real experience. I pay attention to detail and communicate clearly.',
            'I have used these tools in my graduation project and I am confident I can meet the deadline.',
        ];

        foreach ($applicants as $studentId => $appStatus) {
            // The chosen student applied in the first day, before the work started.
            $appliedAt = $task->created_at->copy()->addHours($appStatus === 'accepted' ? mt_rand(2, 20) : mt_rand(3, 72));
            if ($appliedAt->isFuture()) {
                $appliedAt = now()->subHours(mt_rand(1, 6));
            }

            Application::forceCreate([
                'task_id' => $task->id,
                'student_id' => $studentId,
                'cover_letter' => $letters[mt_rand(0, count($letters) - 1)],
                'proposed_solution' => 'I will start with a short discovery call, then deliver the work in two iterations with a review in between.',
                'status' => $appStatus,
                'company_feedback' => match ($appStatus) {
                    'accepted' => 'Your proposal was clear and well structured. Welcome aboard!',
                    'rejected' => 'Thank you for applying. We selected a candidate with closer experience this time.',
                    default => null,
                },
                'created_at' => $appliedAt,
                'updated_at' => $appliedAt,
            ]);
        }
    }

    private function seedPayment(Task $task, User $student, string $status, CommissionCalculator $calculator): void
    {
        $amounts = $calculator->calculate($task->budget);
        $completedAt = Carbon::parse($task->updated_at);
        if ($completedAt->isFuture()) {
            $completedAt = now()->subDays(2);
        }

        // received_at always follows completion, and paid_at always follows received_at.
        $receivedAt = null;
        $paidAt = null;
        if (in_array($status, ['received', 'paid'], true)) {
            $receivedAt = $completedAt->copy()->addDays(mt_rand(1, 3))->min(now()->subHours(30))->max($completedAt->copy()->addHour());
        }
        if ($status === 'paid') {
            $paidAt = $receivedAt->copy()->addDays(mt_rand(1, 5))->min(now()->subHours(2))->max($receivedAt->copy()->addHour());
        }

        Payment::forceCreate([
            'task_id' => $task->id,
            'company_id' => $task->company_id,
            'student_id' => $student->id,
            'gross_amount' => $amounts['gross_amount'],
            'commission_percentage' => $amounts['commission_percentage'],
            'commission_amount' => $amounts['commission_amount'],
            'student_amount' => $amounts['student_amount'],
            'stripe_payment_intent_id' => null,
            'status' => $status,
            'received_at' => $receivedAt,
            'paid_at' => $paidAt,
            'created_at' => $completedAt,
            'updated_at' => $paidAt ?? $receivedAt ?? $completedAt,
        ]);
    }

    private function description(string $title, ?string $company): string
    {
        return "{$company} is looking for a motivated student or recent graduate to: ".lcfirst($title).".\n\n"
            .'You will work directly with our team, receive feedback on each milestone and add a real project to your portfolio. '
            .'The scope is intentionally small and well defined so it can be completed alongside your studies.';
    }

    private function deliverables(string $category): string
    {
        return match ($category) {
            'web-development', 'mobile-development' => "- Source code in a Git repository\n- Short README with setup steps\n- Demo video or live preview link",
            'uiux-design', 'graphic-design' => "- Editable source files\n- Exported assets (PNG/SVG)\n- Short presentation of design decisions",
            'data-analysis', 'business-research' => "- Cleaned dataset\n- Dashboard or report (PDF)\n- Summary of key findings",
            'video-editing' => "- Final video in 1080p\n- Project file\n- Subtitles file",
            default => "- Final document (DOCX/PDF)\n- One round of revisions",
        };
    }
}
