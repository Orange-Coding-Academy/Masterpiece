<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Payment;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Members = students and recent graduates (role = member).
 */
class MemberController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'status' => ['nullable', Rule::in(['active', 'suspended'])],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'name'])],
        ]);

        $query = User::members();

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $like = $this->like($search);
                $q->where('name', 'like', $like)
                    ->orWhere('first_name', 'like', $like)
                    ->orWhere('last_name', 'like', $like)
                    ->orWhere('email', 'like', $like);
            });
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }
        if ($university = $request->query('university')) {
            $query->where('university', $university);
        }

        match ($request->query('sort', 'newest')) {
            'oldest' => $query->oldest()->orderBy('id'),
            'name' => $query->orderBy('first_name')->orderBy('last_name'),
            default => $query->latest()->orderByDesc('id'),
        };

        $page = $query->paginate($this->perPage($request))->withQueryString();

        return $this->success($this->paginated($page, fn (User $m) => $this->row($m), [
            'stats' => $this->stats(),
            'filters' => [
                'universities' => User::members()->whereNotNull('university')->distinct()->orderBy('university')->pluck('university'),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $member = User::members()->with('portfolio')->withCount([
            'applications',
            'assignedTasks',
            'assignedTasks as completed_tasks_count' => fn ($q) => $q->where('status', 'completed'),
        ])->findOrFail($id);

        $portfolio = $member->portfolio;

        return $this->success(array_merge($this->row($member), [
            'first_name' => $member->first_name,
            'last_name' => $member->last_name,
            'phone' => $member->phone,
            'major' => $member->major,
            'graduation_year' => $member->graduation_year,
            'bio' => $member->bio,
            'skills' => Skill::resolve($portfolio?->skills),
            'portfolio' => $portfolio ? [
                'professional_summary' => $portfolio->professional_summary,
                'completed_projects' => collect($portfolio->completed_projects ?? [])->map(fn ($p) => is_array($p) ? [
                    'title' => $p['title'] ?? 'Project',
                    'description' => $p['description'] ?? null,
                    'year' => $p['year'] ?? null,
                ] : ['title' => (string) $p, 'description' => null, 'year' => null])->values(),
            ] : null,
            'applications_count' => $member->applications_count,
            'assigned_tasks_count' => $member->assigned_tasks_count,
            'completed_tasks_count' => $member->completed_tasks_count,
            'total_earnings' => number_format((float) Payment::where('student_id', $member->id)->where('status', Payment::STATUS_PAID)->sum('student_amount'), 2, '.', ''),
            'pending_earnings' => number_format((float) Payment::where('student_id', $member->id)->where('status', Payment::STATUS_RECEIVED)->sum('student_amount'), 2, '.', ''),
            'recent_tasks' => $member->assignedTasks()->latest()->limit(5)->get(['id', 'title', 'status', 'budget'])->map(fn ($t) => [
                'id' => $t->id, 'title' => $t->title, 'status' => $t->status, 'budget' => $t->budget,
            ]),
        ]));
    }

    /** The admin adds a new member (student or graduate). */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules(null), $this->messages());

        $member = new User();
        $member->first_name = $data['first_name'];
        $member->last_name = $data['last_name'];
        $member->name = trim($data['first_name'].' '.$data['last_name']);
        $member->email = strtolower($data['email']);
        $member->phone = $data['phone'];
        $member->university = $data['university'] ?? null;
        $member->major = $data['major'] ?? null;
        $member->graduation_year = $data['graduation_year'] ?? null;
        $member->bio = $data['bio'] ?? null;
        $member->password = $data['password']; // hashed by the model
        $member->role = User::ROLE_MEMBER;
        $member->status = $data['status'];
        $member->approval_status = User::APPROVAL_APPROVED;
        $member->save();

        return $this->success(['member' => $this->row($member), 'stats' => $this->stats()], 'Member added successfully.', 201);
    }

    /** The admin edits a member's information. The password is optional here. */
    public function update(Request $request, int $id): JsonResponse
    {
        $member = User::members()->findOrFail($id);
        $data = $request->validate($this->rules($member->id), $this->messages());

        $member->first_name = $data['first_name'];
        $member->last_name = $data['last_name'];
        $member->name = trim($data['first_name'].' '.$data['last_name']);
        $member->email = strtolower($data['email']);
        $member->phone = $data['phone'];
        $member->university = $data['university'] ?? null;
        $member->major = $data['major'] ?? null;
        $member->graduation_year = $data['graduation_year'] ?? null;
        $member->bio = $data['bio'] ?? null;
        $member->status = $data['status'];

        if (! empty($data['password'])) {
            $member->password = $data['password'];
        }

        $member->save();

        // A suspended member is signed out right away.
        if ($member->status === User::STATUS_SUSPENDED) {
            $member->revokeAccess();
        }

        return $this->success(['member' => $this->row($member), 'stats' => $this->stats()], 'Member updated successfully.');
    }

    /** Validation rules for adding ($id = null) and editing a member. */
    private function rules(?int $id): array
    {
        return [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($id)],
            'phone' => ['required', 'string', 'max:30', 'regex:/^[0-9+\-\s()]{7,30}$/'],
            'university' => ['nullable', 'string', 'max:255'],
            'major' => ['nullable', 'string', 'max:255'],
            'graduation_year' => ['nullable', 'integer', 'min:1980', 'max:'.(now()->year + 8)],
            'bio' => ['nullable', 'string', 'max:2000'],
            'status' => ['required', Rule::in(['active', 'suspended'])],
            // Required when adding, optional when editing.
            'password' => [$id ? 'nullable' : 'required', Password::min(8)->letters()->numbers()],
        ];
    }

    private function messages(): array
    {
        return [
            'phone.regex' => 'Please enter a valid phone number.',
            'email.unique' => 'This email is already used by another account.',
        ];
    }

    /** Suspend or reactivate a member. Members are never deleted. */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['active', 'suspended'])]]);
        $member = User::members()->findOrFail($id);

        if ($member->status === $data['status']) {
            return $this->error('The member is already '.$data['status'].'.', 409);
        }

        $member->update(['status' => $data['status']]);

        if ($data['status'] === User::STATUS_SUSPENDED) {
            $member->revokeAccess(); // ends existing sessions and tokens immediately
        }

        $message = $data['status'] === 'suspended' ? 'Member suspended. Their access has been revoked.' : 'Member reactivated successfully.';

        return $this->success(['member' => $this->row($member->fresh()), 'stats' => $this->stats()], $message);
    }

    private function row(User $m): array
    {
        return [
            'id' => $m->id,
            'full_name' => $m->fullName(),
            'email' => $m->email,
            'university' => $m->university,
            'avatar_url' => $m->avatarUrl(),
            'status' => $m->status,
            'created_at' => $this->iso($m->created_at),
        ];
    }

    private function stats(): array
    {
        return [
            'total' => User::members()->count(),
            'active' => User::members()->where('status', 'active')->count(),
            'suspended' => User::members()->where('status', 'suspended')->count(),
            'new_this_month' => User::members()->where('created_at', '>=', now()->startOfMonth())->count(),
        ];
    }
}
