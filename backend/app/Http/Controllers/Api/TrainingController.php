<?php

namespace App\Http\Controllers\Api;

use App\Models\Category;
use App\Models\Training;
use App\Support\TrainingPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The public trainings page. Anyone can see it, login is needed only to apply.
 *
 *   GET /api/trainings?search=&category_id=&mode=&sort=newest|oldest&page=
 *   GET /api/trainings/filters
 *   GET /api/trainings/{slug}
 */
class TrainingController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $query = Training::with(['company', 'category'])
            ->withCount(['applications as taken_seats' => fn ($q) => $q->whereIn('status', ['accepted', 'completed'])])
            ->available();

        if ($request->filled('search')) {
            $like = $this->like($request->query('search'));
            $query->where(fn ($q) => $q->where('title', 'like', $like)->orWhere('description', 'like', $like));
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->query('category_id'));
        }
        if (in_array($request->query('mode'), Training::MODES, true)) {
            $query->where('mode', $request->query('mode'));
        }

        $sort = $request->query('sort') === 'oldest' ? 'asc' : 'desc';
        $trainings = $query->orderBy('created_at', $sort)->orderBy('id', $sort)->paginate($this->perPage($request, 9));

        return $this->success($this->paginated($trainings, fn (Training $t) => TrainingPresenter::card($t)));
    }

    public function show(string $slug): JsonResponse
    {
        $training = Training::with(['company', 'category'])->where('slug', $slug)->available()->firstOrFail();

        return $this->success(TrainingPresenter::details($training));
    }

    public function filters(): JsonResponse
    {
        return $this->success([
            'categories' => Category::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'modes' => collect(Training::MODE_LABELS)->map(fn ($label, $value) => ['value' => $value, 'label' => $label])->values(),
        ]);
    }
}
