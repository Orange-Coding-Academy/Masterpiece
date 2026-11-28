<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Skill;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * The central skill catalogue. Note: "skill category" (e.g. Design, Development)
 * is a simple text label and is NOT the same thing as a task category.
 */
class SkillController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['sort' => ['nullable', Rule::in(['name', 'newest', 'oldest', 'category'])]]);

        $query = Skill::query();

        if ($search = $request->query('search')) {
            $query->where('name', 'like', $this->like($search));
        }
        if ($category = $request->query('category')) {
            $query->where('category', $category);
        }

        match ($request->query('sort', 'name')) {
            'newest' => $query->latest()->orderByDesc('id'),
            'oldest' => $query->oldest()->orderBy('id'),
            'category' => $query->orderBy('category')->orderBy('name'),
            default => $query->orderBy('name'),
        };

        $page = $query->paginate($this->perPage($request, 12))->withQueryString();
        $categories = Skill::whereNotNull('category')->distinct()->orderBy('category')->pluck('category');

        return $this->success($this->paginated($page, fn (Skill $s) => $this->row($s), [
            'stats' => [
                'total' => Skill::count(),
                'categories' => $categories->count(),
                'new_this_month' => Skill::where('created_at', '>=', now()->startOfMonth())->count(),
            ],
            'filters' => ['categories' => $categories],
        ]));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', 'unique:skills,name'],
            'category' => ['nullable', 'string', 'max:100'],
        ], ['name.unique' => 'This skill already exists.']);

        $data['name'] = trim($data['name']);
        $data['category'] = isset($data['category']) ? trim($data['category']) ?: null : null;
        $data['slug'] = Skill::uniqueSlug($data['name']);

        $skill = Skill::create($data);

        return $this->success($this->row($skill), 'Skill created successfully.', 201);
    }

    public function show(int $id): JsonResponse
    {
        $skill = Skill::findOrFail($id);

        return $this->success($this->row($skill) + ['references' => $skill->referenceCounts()]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $skill = Skill::findOrFail($id);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('skills', 'name')->ignore($skill->id)],
            'category' => ['nullable', 'string', 'max:100'],
        ], ['name.unique' => 'This skill already exists.']);

        $data['name'] = trim($data['name']);
        $data['category'] = isset($data['category']) ? trim($data['category']) ?: null : null;
        if ($data['name'] !== $skill->name) {
            $data['slug'] = Skill::uniqueSlug($data['name'], $skill->id);
        }

        $skill->update($data);

        return $this->success($this->row($skill->fresh()), 'Skill updated successfully.');
    }

    /** A skill still referenced by task or portfolio JSON data cannot be deleted. */
    public function destroy(int $id): JsonResponse
    {
        $skill = Skill::findOrFail($id);
        $refs = $skill->referenceCounts();

        if ($refs['tasks'] > 0 || $refs['portfolios'] > 0) {
            return $this->error(
                "\"{$skill->name}\" is still used by {$refs['tasks']} task(s) and {$refs['portfolios']} portfolio(s), so it cannot be deleted.",
                409
            );
        }

        $skill->delete();

        return $this->success(null, 'Skill deleted successfully.');
    }

    private function row(Skill $s): array
    {
        return [
            'id' => $s->id,
            'name' => $s->name,
            'slug' => $s->slug,
            'category' => $s->category,
            'created_at' => $this->iso($s->created_at),
        ];
    }
}
