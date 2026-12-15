<?php

namespace App\Http\Controllers\Api;

use App\Models\Category;
use App\Models\CommissionRule;
use App\Models\Setting;
use App\Models\Skill;
use App\Models\Task;
use App\Services\CommissionCalculator;
use App\Support\TaskPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public, read-only endpoints used by the landing page and the registration forms.
 */
class PublicController extends ApiController
{
    /** Only active categories and only safe public fields. */
    public function categories(): JsonResponse
    {
        $categories = Category::where('is_active', true)
            ->withCount(['tasks as open_tasks_count' => fn ($q) => $q->where('status', 'open')])
            ->orderBy('name')
            ->get()
            ->map(fn (Category $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'description' => $c->description,
                'open_tasks_count' => $c->open_tasks_count,
            ]);

        return $this->success($categories);
    }

    /**
     * Active commission rules + worked examples calculated by the backend, so the
     * company registration page always shows the real, current policy.
     */
    public function commissionRules(CommissionCalculator $calculator): JsonResponse
    {
        $rules = CommissionRule::active()->orderBy('min_amount')->get();

        $examples = [];
        foreach (['40.00', '100.00'] as $amount) {
            try {
                $examples[] = $calculator->calculate($amount);
            } catch (\RuntimeException) {
                // amount not covered by the current rules; skip the example
            }
        }

        return $this->success([
            'currency' => Setting::currency(),
            'rules' => $rules->map->toPublicArray()->values(),
            'examples' => $examples,
        ]);
    }

    /**
     * The public tasks page: every open task from every company. Anyone can see it.
     *   GET /api/tasks?search=&category_id=&skill=&sort=newest|oldest&page=
     */
    public function tasks(Request $request): JsonResponse
    {
        $query = Task::with(['company', 'category'])
            ->where('status', 'open')
            ->whereHas('company', fn ($q) => $q->where('status', 'active'));

        if ($request->filled('search')) {
            $like = $this->like($request->query('search'));
            $query->where(fn ($q) => $q->where('title', 'like', $like)->orWhere('description', 'like', $like));
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->query('category_id'));
        }

        $sort = $request->query('sort') === 'oldest' ? 'asc' : 'desc';
        $tasks = $query->orderBy('created_at', $sort)->get();

        // Skills are saved as a list inside each task, so we filter them in PHP.
        if ($request->filled('skill')) {
            $skill = strtolower($request->query('skill'));
            $tasks = $tasks->filter(function (Task $task) use ($skill) {
                $names = array_map('strtolower', array_merge($task->skillNames(), $task->programming_languages ?? [], $task->required_tools ?? []));

                return in_array($skill, $names, true);
            })->values();
        }

        // Pages of 9 tasks.
        $perPage = $this->perPage($request, 9);
        $page = max(1, (int) $request->query('page', 1));
        $paginator = new \Illuminate\Pagination\LengthAwarePaginator(
            $tasks->forPage($page, $perPage)->values(),
            $tasks->count(),
            $perPage,
            $page
        );

        return $this->success($this->paginated($paginator, fn (Task $task) => TaskPresenter::card($task)));
    }

    /** One open task (the public task page). GET /api/tasks/{slug} */
    public function task(string $slug): JsonResponse
    {
        $task = Task::with(['company', 'category'])
            ->where('slug', $slug)
            ->whereIn('status', ['open'])
            ->firstOrFail();

        return $this->success(TaskPresenter::details($task));
    }

    /** Categories and skills for the filters of the public tasks page. */
    public function taskFilters(): JsonResponse
    {
        return $this->success([
            'categories' => Category::where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'skills' => Skill::orderBy('name')->pluck('name'),
        ]);
    }
}
