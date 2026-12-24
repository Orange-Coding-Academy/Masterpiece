<?php

namespace App\Http\Controllers\Api\Company;

use App\Http\Controllers\Api\ApiController;
use App\Models\Category;
use App\Models\Training;
use App\Models\TrainingApplication;
use App\Notifications\TaskBridgeNotification;
use App\Services\PortfolioService;
use App\Support\TrainingPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The company's training opportunities and the students who applied.
 *
 *   GET    /api/company/trainings                          my trainings (search, status, pages)
 *   POST   /api/company/trainings                          add a training (shown to students right away)
 *   GET    /api/company/trainings/{id}                     one training + its applicants
 *   PUT    /api/company/trainings/{id}                     edit
 *   DELETE /api/company/trainings/{id}                     delete (only if nobody was accepted)
 *   POST   /api/company/training-applications/{id}/accept   accept a student
 *   POST   /api/company/training-applications/{id}/reject   refuse a student
 *   POST   /api/company/training-applications/{id}/complete the student finished -> added to the portfolio
 */
class TrainingController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $companyId = $request->user()->id;

        $query = Training::with('category')
            ->where('company_id', $companyId)
            ->withCount([
                'applications',
                'applications as pending_count' => fn ($q) => $q->where('status', 'pending'),
                'applications as taken_seats' => fn ($q) => $q->whereIn('status', ['accepted', 'completed']),
            ]);

        if ($request->filled('search')) {
            $query->where('title', 'like', $this->like($request->query('search')));
        }
        if (in_array($request->query('status'), ['open', 'closed'], true)) {
            $query->where('status', $request->query('status'));
        }

        $trainings = $query->latest()->orderByDesc('id')->paginate($this->perPage($request, 9));

        $base = Training::where('company_id', $companyId);
        $applications = TrainingApplication::whereHas('training', fn ($q) => $q->where('company_id', $companyId));

        return $this->success($this->paginated($trainings, fn (Training $t) => $this->row($t), [
            'stats' => [
                'total' => (clone $base)->count(),
                'open' => (clone $base)->where('status', 'open')->count(),
                'pending' => (clone $applications)->where('status', 'pending')->count(),
                'trainees' => (clone $applications)->where('status', 'accepted')->count(),
                'completed' => (clone $applications)->where('status', 'completed')->count(),
            ],
            'categories' => Category::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'can_publish' => $request->user()->canPublishTasks(),
        ]));
    }

    public function store(Request $request): JsonResponse
    {
        if (! $request->user()->canPublishTasks()) {
            return $this->error('Your company must be approved by the admin before publishing trainings.', 403);
        }

        $data = $this->validateForm($request);
        $data['company_id'] = $request->user()->id;
        $data['slug'] = Training::makeSlug($data['title']);
        $data['status'] = 'open';

        $training = Training::create($data);

        return $this->success($this->row($training->load('category')), 'Your training was published. Students can see it now.', 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $training = $this->findMine($request, $id);
        $training->load(['category', 'company', 'applications' => fn ($q) => $q->with('student')->latest()]);

        return $this->success(array_merge(TrainingPresenter::details($training), [
            'pending_count' => $training->applications->where('status', 'pending')->count(),
            'applications' => $training->applications->map(fn (TrainingApplication $a) => $this->applicant($a))->values(),
        ]));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $training = $this->findMine($request, $id);
        $data = $this->validateForm($request, $training);

        // Seats cannot be fewer than the students already accepted.
        $taken = $training->takenSeats();
        if ($data['seats'] < $taken) {
            return $this->error('You already accepted '.$taken.' students. Seats cannot be fewer than that.', 422, [
                'seats' => ['You already accepted '.$taken.' students.'],
            ]);
        }

        $training->update($data);

        return $this->success($this->row($training->fresh('category')), 'Training updated.');
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $training = $this->findMine($request, $id);

        if ($training->applications()->whereIn('status', ['accepted', 'completed'])->exists()) {
            return $this->error('You cannot delete a training after accepting students. You can close it instead.', 409);
        }

        // Students who were waiting are told the training was removed.
        foreach ($training->applications()->with('student')->get() as $application) {
            $application->student?->notify(new TaskBridgeNotification(
                'training_removed',
                'Training removed',
                'The training "'.$training->title.'" was removed by the company.',
                '/member/applications?type=trainings'
            ));
        }

        $training->delete();

        return $this->success(null, 'Training deleted.');
    }

    public function accept(Request $request, int $id): JsonResponse
    {
        $application = $this->findApplication($request, $id);
        $training = $application->training;
        $note = $request->validate(['note' => ['nullable', 'string', 'max:2000']])['note'] ?? null;

        if ($application->status !== 'pending') {
            return $this->error('This application has already been answered.', 409);
        }
        if ($training->takenSeats() >= $training->seats) {
            return $this->error('All the seats of this training are taken. Add more seats to accept this student.', 409);
        }

        $application->update(['status' => 'accepted', 'company_note' => $note]);

        // When all seats are taken, the training closes by itself.
        if ($training->takenSeats() >= $training->seats) {
            $training->update(['status' => 'closed']);
        }

        $application->student?->notify(new TaskBridgeNotification(
            'training_accepted',
            'Training application accepted',
            $training->company?->company_name.' accepted you for the training "'.$training->title.'". Contact them at '.$training->company?->email.'.',
            '/member/applications?type=trainings'
        ));

        return $this->success($this->applicant($application->fresh('student')), 'Student accepted. They were notified.');
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $application = $this->findApplication($request, $id);
        $note = $request->validate(['note' => ['nullable', 'string', 'max:2000']])['note'] ?? null;

        if ($application->status !== 'pending') {
            return $this->error('This application has already been answered.', 409);
        }

        $application->update(['status' => 'rejected', 'company_note' => $note]);

        $application->student?->notify(new TaskBridgeNotification(
            'training_rejected',
            'Training application not selected',
            'Your application for the training "'.$application->training->title.'" was not selected.',
            '/member/applications?type=trainings'
        ));

        return $this->success($this->applicant($application->fresh('student')), 'Application rejected.');
    }

    public function complete(Request $request, int $id, PortfolioService $portfolios): JsonResponse
    {
        $application = $this->findApplication($request, $id);
        $note = $request->validate(['note' => ['nullable', 'string', 'max:2000']])['note'] ?? null;

        if ($application->status !== 'accepted') {
            return $this->error('Only an accepted student can finish the training.', 409);
        }

        $application->update([
            'status' => 'completed',
            'completed_at' => now(),
            'company_note' => $note ?: $application->company_note,
        ]);

        $training = $application->training;
        if ($application->student) {
            $portfolios->addTraining($application->student, $training);
        }

        $application->student?->notify(new TaskBridgeNotification(
            'training_completed',
            'Training completed',
            'You finished the training "'.$training->title.'". It was added to your portfolio.',
            '/member/portfolio'
        ));

        return $this->success($this->applicant($application->fresh('student')), 'Training marked as completed. It was added to the student\'s portfolio.');
    }

    private function findMine(Request $request, int $id): Training
    {
        return Training::where('company_id', $request->user()->id)->findOrFail($id);
    }

    private function findApplication(Request $request, int $id): TrainingApplication
    {
        return TrainingApplication::with(['student', 'training.company'])
            ->whereHas('training', fn ($q) => $q->where('company_id', $request->user()->id))
            ->findOrFail($id);
    }

    private function validateForm(Request $request, ?Training $training = null): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'min:5', 'max:150'],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')],
            'description' => ['required', 'string', 'min:30', 'max:5000'],
            'what_you_will_learn' => ['nullable', 'string', 'max:3000'],
            'requirements' => ['nullable', 'string', 'max:3000'],
            'skills' => ['nullable', 'array', 'max:15'],
            'skills.*' => ['string', 'max:60'],
            'mode' => ['required', Rule::in(Training::MODES)],
            'location' => ['nullable', 'required_unless:mode,remote', 'string', 'max:120'],
            'duration_weeks' => ['required', 'integer', 'min:1', 'max:52'],
            'start_date' => ['nullable', 'date'],
            'deadline' => ['required', 'date', $training ? 'after_or_equal:'.min(now()->toDateString(), $training->deadline->toDateString()) : 'after_or_equal:today'],
            'seats' => ['required', 'integer', 'min:1', 'max:100'],
            'status' => ['nullable', Rule::in(['open', 'closed'])],
        ], [
            'location.required_unless' => 'Write the city for on-site and hybrid trainings.',
            'deadline.after_or_equal' => 'The last day to apply cannot be in the past.',
        ], [
            'deadline' => 'last day to apply',
            'duration_weeks' => 'duration',
            'what_you_will_learn' => 'what students will learn',
        ]);

        $data['skills'] = array_values(array_unique(array_filter(array_map('trim', $data['skills'] ?? []))));
        if ($data['mode'] === 'remote') {
            $data['location'] = null;
        }
        if (! $training) {
            unset($data['status']);
        } elseif (empty($data['status'])) {
            unset($data['status']);
        }

        return $data;
    }

    private function row(Training $training): array
    {
        return array_merge(TrainingPresenter::card($training), [
            'description' => $training->description,
            'what_you_will_learn' => $training->what_you_will_learn,
            'requirements' => $training->requirements,
            'applications_count' => $training->applications_count ?? $training->applications()->count(),
            'pending_count' => $training->pending_count ?? $training->applications()->where('status', 'pending')->count(),
            'is_expired' => $training->deadline && $training->deadline->lt(now()->startOfDay()),
            'can_delete' => ($training->taken_seats ?? $training->takenSeats()) === 0,
        ]);
    }

    private function applicant(TrainingApplication $application): array
    {
        $student = $application->student;

        return [
            'id' => $application->id,
            'status' => $application->status,
            'status_label' => $application->statusLabel(),
            'cover_letter' => $application->cover_letter,
            'links' => $application->links ?? [],
            'company_note' => $application->company_note,
            'completed_at' => $this->iso($application->completed_at),
            'created_at' => $this->iso($application->created_at),
            'student' => $student ? [
                'id' => $student->id,
                'name' => $student->fullName(),
                'email' => $student->email,
                'university' => $student->university,
                'major' => $student->major,
                'avatar_url' => $student->avatarUrl(),
                'portfolio_url' => $student->portfolio_slug ? rtrim(config('taskbridge.frontend_url'), '/').'/portfolio/'.$student->portfolio_slug : null,
            ] : null,
        ];
    }
}
