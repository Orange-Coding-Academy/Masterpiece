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
        ['digital-marketing', 'Create a marketing campaign for Ramadan offers', ['Social Media Marketing', 'Copywriting'], ['Meta Business Suite'], [], 80, 180],
        ['digital-marketing', 'Perform an SEO audit for an e-commerce store', ['SEO', 'Google Analytics'], ['Google Search Console'], [], 60, 140],
        ['digital-marketing', 'Set up an email newsletter sequence', ['Email Marketing', 'Copywriting'], ['Mailchimp'], [], 40, 90],
        ['video-editing', 'Edit a 60-second promotional video', ['Video Editing', 'Motion Graphics'], ['Premiere Pro'], [], 50, 130],
        ['video-editing', 'Create animated captions for short reels', ['Motion Graphics'], ['After Effects'], [], 20, 45],
        ['web-development', 'Speed up page load times of a React storefront', ['React', 'JavaScript'], ['Lighthouse'], ['JavaScript'], 80, 200],
        ['uiux-design', 'Redesign the dashboard of a learning platform', ['Figma', 'UX Design'], ['Figma'], [], 100, 240],
    ];

    /**
     * Status of each of the 60 tasks:
     * 3 draft, 15 open, 8 in progress, 5 submitted, 2 revision requested, 25 completed, 2 cancelled.
     */
    private function statusPlan(): array
    {
        return array_merge(
            array_fill(0, 25, 'completed'),
            array_fill(0, 15, 'open'),
            array_fill(0, 8, 'in_progress'),
            array_fill(0, 5, 'submitted'),
            array_fill(0, 2, 'revision_requested'),
            array_fill(0, 3, 'draft'),
            array_fill(0, 2, 'cancelled'),
        );
    }

    /** Payment status for the 25 completed tasks: 6 pending, 9 received, 9 paid, 1 failed. */
    private function paymentPlan(): array
    {
        return array_merge(
            array_fill(0, 9, 'paid'),
            array_fill(0, 9, 'received'),
            array_fill(0, 6, 'pending'),
            ['failed'],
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
            $paymentPlan = $this->paymentPlan();
            $completedIndex = 0;
            $studentCursor = 0;

            foreach ($statuses as $i => $status) {
                $template = self::TEMPLATES[$i % count(self::TEMPLATES)];
                [$categorySlug, $title, $skillNames, $tools, $languages, $minBudget, $maxBudget] = $template;
                $company = $companies[$i % $companies->count()];

                // Completed work is older, open tasks are more recent.
                $daysAgo = match ($status) {
                    'completed' => mt_rand(6, 172),
                    'open', 'draft' => mt_rand(1, 45),
                    default => mt_rand(10, 70),
                };
                $created = now()->subDays($daysAgo)->setTime(mt_rand(8, 19), mt_rand(0, 59));
                $created = $created->max($company->created_at->copy()->addDay());

                // A few budgets are set exactly on the commission boundary for demonstration.
                $budget = match ($i) {
                    0 => 40, 1 => 50, 2 => 100, 3 => 49.99,
                    default => mt_rand($minBudget, $maxBudget),
                };

                $estimatedDays = mt_rand(2, 14);
                $assigned = in_array($status, ['in_progress', 'submitted', 'revision_requested', 'completed'], true)
                    ? $students[$studentCursor++ % $students->count()]
                    : null;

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
                    'deadline' => $created->copy()->addDays($estimatedDays + mt_rand(3, 10))->toDateString(),
                    'estimated_days' => $estimatedDays,
                    // Skill IDs (not names) inside the JSON array.
                    'required_skills' => collect($skillNames)->map(fn ($n) => $skills[$n] ?? null)->filter()->values()->all(),
                    'required_tools' => $tools,
                    'programming_languages' => $languages,
                    'workflow_instructions' => "1. Review the brief and ask questions in the first 24 hours.\n2. Share a first draft for feedback.\n3. Apply feedback and deliver final files.",
                    'coding_example' => $languages && in_array('PHP', $languages, true)
                        ? "Route::get('/api/bookings', [BookingController::class, 'index']);"
                        : null,
                    'submission_description' => in_array($status, ['submitted', 'revision_requested', 'completed'], true)
                        ? 'Final files are shared in the attached folder together with a short walkthrough of the decisions made.'
                        : null,
                    'revision_feedback' => $status === 'revision_requested'
                        ? 'Great start. Please improve the mobile layout and align the colours with our brand guide.'
                        : null,
                    'status' => $status,
                    'created_at' => $created,
                    'updated_at' => $created->copy()->addDays($status === 'completed' ? $estimatedDays : 1),
                ]);

                $this->seedApplications($task, $assigned, $students, $suspended, $status);

                if ($status === 'completed') {
                    $this->seedPayment($task, $assigned, $paymentPlan[$completedIndex++] ?? 'pending', $calculator);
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
        $pool = $students->concat($suspended)->shuffle();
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
            $appliedAt = $task->created_at->copy()->addHours(mt_rand(3, 72));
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
            'stripe_payment_intent_id' => null, // demo data: no real provider involved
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
