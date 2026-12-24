<?php

namespace App\Http\Controllers\Api\Member;

use App\Http\Controllers\Api\ApiController;
use App\Models\Training;
use App\Models\TrainingApplication;
use App\Notifications\TaskBridgeNotification;
use App\Services\PortfolioService;
use App\Support\TaskPresenter;
use App\Support\TrainingPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The student's training applications.
 *
 *   GET    /api/member/trainings/{id}/apply          the apply form: training + student info + portfolio
 *   POST   /api/member/trainings/{id}/apply          send the application -> the company is notified
 *   GET    /api/member/training-applications         my training applications (filter: status)
 *   DELETE /api/member/training-applications/{id}    delete (only while pending) -> the company is notified
 */
class TrainingController extends ApiController
{
    public function form(Request $request, int $id, PortfolioService $portfolios): JsonResponse
    {
        $student = $request->user();
        $training = Training::with(['company', 'category'])->available()->findOrFail($id);

        return $this->success([
            'training' => TrainingPresenter::details($training),
            'student' => TaskPresenter::student($student),
            'portfolio' => $portfolios->toArray($student),
            'already_applied' => TrainingApplication::where('training_id', $id)->where('student_id', $student->id)->exists(),
        ]);
    }

    public function apply(Request $request, int $id): JsonResponse
    {
        $student = $request->user();
        $data = $request->validate([
            'cover_letter' => ['required', 'string', 'min:30', 'max:3000'],
            'links' => ['nullable', 'array', 'max:5'],
            'links.*' => ['nullable', 'url:http,https', 'max:500'],
        ], [
            'cover_letter.required' => 'Tell the company why you want this training.',
            'cover_letter.min' => 'Write at least 30 characters about why you want this training.',
            'links.*.url' => 'Each link must be a full address that starts with https://',
        ]);

        $training = Training::with('company')->available()->find($id);
        if (! $training) {
            return $this->error('This training is not open for applications anymore.', 409);
        }
        if ($training->takenSeats() >= $training->seats) {
            return $this->error('All the seats of this training are taken.', 409);
        }
        if (TrainingApplication::where('training_id', $id)->where('student_id', $student->id)->exists()) {
            return $this->error('You already applied to this training.', 409);
        }

        $application = TrainingApplication::create([
            'training_id' => $training->id,
            'student_id' => $student->id,
            'cover_letter' => $data['cover_letter'],
            'links' => array_values(array_filter(array_map('trim', array_map('strval', $data['links'] ?? [])))),
            'status' => 'pending',
        ]);

        $training->company?->notify(new TaskBridgeNotification(
            'new_training_application',
            'New training application',
            $student->fullName().' applied for the training "'.$training->title.'".',
            '/company/trainings?view='.$training->id
        ));

        return $this->success($this->row($application->load('training.company', 'training.category')), 'Your application was sent to the company.', 201);
    }

    public function index(Request $request): JsonResponse
    {
        $student = $request->user();

        $query = TrainingApplication::with(['training.company', 'training.category'])->where('student_id', $student->id);
        if (in_array($request->query('status'), TrainingApplication::STATUSES, true)) {
            $query->where('status', $request->query('status'));
        }

        $applications = $query->latest()->paginate($this->perPage($request, 8));

        $counts = TrainingApplication::where('student_id', $student->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        return $this->success($this->paginated($applications, fn (TrainingApplication $a) => $this->row($a), [
            'counts' => [
                'all' => (int) $counts->sum(),
                'pending' => (int) ($counts['pending'] ?? 0),
                'accepted' => (int) ($counts['accepted'] ?? 0),
                'completed' => (int) ($counts['completed'] ?? 0),
                'rejected' => (int) ($counts['rejected'] ?? 0),
            ],
        ]));
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $application = TrainingApplication::with('training.company')->where('student_id', $request->user()->id)->findOrFail($id);

        if ($application->status !== 'pending') {
            return $this->error('You can only delete an application while it is pending.', 409);
        }

        $training = $application->training;
        $application->delete();

        $training?->company?->notify(new TaskBridgeNotification(
            'training_application_withdrawn',
            'Training application withdrawn',
            $request->user()->fullName().' withdrew the application for the training "'.$training->title.'".',
            '/company/trainings?view='.$training->id
        ));

        return $this->success(null, 'Your application was deleted.');
    }

    private function row(TrainingApplication $application): array
    {
        $training = $application->training;

        return [
            'id' => $application->id,
            'status' => $application->status,
            'status_label' => $application->statusLabel(),
            'cover_letter' => $application->cover_letter,
            'links' => $application->links ?? [],
            'company_note' => $application->company_note,
            // The company email is shown only after the student is accepted, to contact them.
            'company_email' => in_array($application->status, ['accepted', 'completed'], true) ? $training?->company?->email : null,
            'can_delete' => $application->status === 'pending',
            'completed_at' => $this->iso($application->completed_at),
            'created_at' => $this->iso($application->created_at),
            'training' => $training ? TrainingPresenter::card($training) : null,
        ];
    }
}
