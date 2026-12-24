<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Training;
use App\Models\TrainingApplication;
use App\Notifications\TaskBridgeNotification;
use App\Support\TrainingPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The admin watches every training: close or reopen it, or delete it.
 *
 *   GET    /api/admin/trainings               list (search, status, company, pages)
 *   GET    /api/admin/trainings/{id}          details + applicants
 *   PATCH  /api/admin/trainings/{id}/status   { status: open | closed }
 *   DELETE /api/admin/trainings/{id}
 */
class TrainingController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $query = Training::with(['company', 'category'])->withCount([
            'applications',
            'applications as taken_seats' => fn ($q) => $q->whereIn('status', ['accepted', 'completed']),
        ]);

        if ($request->filled('search')) {
            $like = $this->like($request->query('search'));
            $query->where(fn ($q) => $q->where('title', 'like', $like)
                ->orWhereHas('company', fn ($c) => $c->where('company_name', 'like', $like)));
        }
        if (in_array($request->query('status'), ['open', 'closed'], true)) {
            $query->where('status', $request->query('status'));
        }

        $trainings = $query->latest()->orderByDesc('id')->paginate($this->perPage($request));

        return $this->success($this->paginated($trainings, fn (Training $t) => array_merge(TrainingPresenter::card($t), [
            'applications_count' => $t->applications_count,
            'is_expired' => $t->deadline && $t->deadline->lt(now()->startOfDay()),
        ]), [
            'stats' => [
                'total' => Training::count(),
                'open' => Training::available()->count(),
                'applications' => TrainingApplication::count(),
                'completed' => TrainingApplication::where('status', 'completed')->count(),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $training = Training::with(['company', 'category', 'applications.student'])->findOrFail($id);

        return $this->success(array_merge(TrainingPresenter::details($training), [
            'company_email' => $training->company?->email,
            'applications' => $training->applications->map(fn (TrainingApplication $a) => [
                'id' => $a->id,
                'status' => $a->status,
                'status_label' => $a->statusLabel(),
                'student_name' => $a->student?->fullName(),
                'student_university' => $a->student?->university,
                'created_at' => $this->iso($a->created_at),
            ])->values(),
        ]));
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['open', 'closed'])]]);
        $training = Training::with('company')->findOrFail($id);
        $training->update(['status' => $data['status']]);

        $training->company?->notify(new TaskBridgeNotification(
            'training_status',
            $data['status'] === 'closed' ? 'Training closed by the admin' : 'Training opened again',
            'The admin '.($data['status'] === 'closed' ? 'closed' : 'opened again').' your training "'.$training->title.'".',
            '/company/trainings'
        ));

        return $this->success(['id' => $training->id, 'status' => $training->status], $data['status'] === 'closed' ? 'Training closed.' : 'Training opened.');
    }

    public function destroy(int $id): JsonResponse
    {
        $training = Training::with('company')->findOrFail($id);
        $title = $training->title;
        $company = $training->company;
        $training->delete();

        $company?->notify(new TaskBridgeNotification(
            'training_removed',
            'Training removed by the admin',
            'The admin removed your training "'.$title.'".',
            '/company/trainings'
        ));

        return $this->success(null, 'Training deleted.');
    }
}
