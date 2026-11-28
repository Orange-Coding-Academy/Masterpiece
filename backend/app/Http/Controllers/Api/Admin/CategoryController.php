<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Task categories (used by companies when they publish tasks).
 */
class CategoryController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(['active', 'inactive'])],
            'sort' => ['nullable', Rule::in(['name', 'newest', 'oldest', 'tasks'])],
        ]);

        $query = Category::withCount('tasks');

        if ($search = $request->query('search')) {
            $like = $this->like($search);
            $query->where(fn ($q) => $q->where('name', 'like', $like)->orWhere('description', 'like', $like));
        }
        if ($status = $request->query('status')) {
            $query->where('is_active', $status === 'active');
        }

        match ($request->query('sort', 'name')) {
            'newest' => $query->latest()->orderByDesc('id'),
            'oldest' => $query->oldest()->orderBy('id'),
            'tasks' => $query->orderByDesc('tasks_count'),
            default => $query->orderBy('name'),
        };

        $page = $query->paginate($this->perPage($request))->withQueryString();

        return $this->success($this->paginated($page, fn (Category $c) => $this->row($c), [
            'stats' => [
                'total' => Category::count(),
                'active' => Category::where('is_active', true)->count(),
                'inactive' => Category::where('is_active', false)->count(),
            ],
        ]));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:categories,name'],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['required', 'boolean'],
        ], ['name.unique' => 'A category with this name already exists.']);

        $data['name'] = trim($data['name']);
        $data['slug'] = Category::uniqueSlug($data['name']);

        $category = Category::create($data)->loadCount('tasks');

        return $this->success($this->row($category), 'Category created successfully.', 201);
    }

    public function show(int $id): JsonResponse
    {
        return $this->success($this->row(Category::withCount('tasks')->findOrFail($id)));
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $category = Category::findOrFail($id);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('categories', 'name')->ignore($category->id)],
            'description' => ['nullable', 'string', 'max:1000'],
            'is_active' => ['required', 'boolean'],
        ], ['name.unique' => 'A category with this name already exists.']);

        $data['name'] = trim($data['name']);
        if ($data['name'] !== $category->name) {
            $data['slug'] = Category::uniqueSlug($data['name'], $category->id);
        }

        $category->update($data);

        return $this->success($this->row($category->fresh()->loadCount('tasks')), 'Category updated successfully.');
    }

    /**
     * Categories already used by tasks cannot be deleted (the tasks would lose their
     * classification); the admin is asked to deactivate them instead.
     */
    public function destroy(int $id): JsonResponse
    {
        $category = Category::withCount('tasks')->findOrFail($id);

        if ($category->tasks_count > 0) {
            return $this->error(
                "This category is used by {$category->tasks_count} task(s) and cannot be deleted. Deactivate it instead to hide it from new tasks.",
                409
            );
        }

        $category->delete();

        return $this->success(null, 'Category deleted successfully.');
    }

    private function row(Category $c): array
    {
        return [
            'id' => $c->id,
            'name' => $c->name,
            'slug' => $c->slug,
            'description' => $c->description,
            'is_active' => $c->is_active,
            'tasks_count' => $c->tasks_count ?? 0,
            'created_at' => $this->iso($c->created_at),
        ];
    }
}
