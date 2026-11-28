<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Api\ApiController;
use App\Models\Application;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Company accounts (role = company), whatever their approval status.
 */
class CompanyController extends ApiController
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'approval' => ['nullable', Rule::in(['pending', 'approved', 'rejected'])],
            'status' => ['nullable', Rule::in(['active', 'suspended'])],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'name'])],
        ]);

        $query = User::companies()->withCount('tasks');

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $like = $this->like($search);
                $q->where('company_name', 'like', $like)
                    ->orWhere('name', 'like', $like)
                    ->orWhere('email', 'like', $like);
            });
        }
        if ($industry = $request->query('industry')) {
            $query->where('company_industry', $industry);
        }
        if ($approval = $request->query('approval')) {
            $query->where('approval_status', $approval);
        }
        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        match ($request->query('sort', 'newest')) {
            'oldest' => $query->oldest()->orderBy('id'),
            'name' => $query->orderBy('company_name'),
            default => $query->latest()->orderByDesc('id'),
        };

        $page = $query->paginate($this->perPage($request))->withQueryString();

        return $this->success($this->paginated($page, fn (User $c) => $this->row($c), [
            'stats' => $this->stats(),
            'filters' => [
                'industries' => User::companies()->whereNotNull('company_industry')->distinct()->orderBy('company_industry')->pluck('company_industry'),
            ],
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $company = User::companies()->withCount([
            'tasks',
            'tasks as completed_tasks_count' => fn ($q) => $q->where('status', 'completed'),
        ])->findOrFail($id);

        $applicationsReceived = Application::whereHas('task', fn ($q) => $q->where('company_id', $company->id))->count();

        return $this->success(array_merge($this->row($company), [
            'first_name' => $company->first_name,
            'last_name' => $company->last_name,
            'phone' => $company->phone,
            'company_website' => $company->company_website,
            'company_description' => $company->company_description,
            'tasks_count' => $company->tasks_count,
            'completed_tasks_count' => $company->completed_tasks_count,
            'applications_received' => $applicationsReceived,
            'total_payments' => number_format((float) Payment::where('company_id', $company->id)
                ->whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])->sum('gross_amount'), 2, '.', ''),
            'payments_count' => Payment::where('company_id', $company->id)
                ->whereIn('status', [Payment::STATUS_RECEIVED, Payment::STATUS_PAID])->count(),
        ]));
    }

    /** Approve or reject a company. Takes effect immediately (checked on every request). */
    public function updateApproval(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['approval_status' => ['required', Rule::in(['approved', 'rejected'])]]);
        $company = User::companies()->findOrFail($id);

        if ($company->approval_status === $data['approval_status']) {
            return $this->error('This company is already '.$data['approval_status'].'.', 409);
        }

        $company->update(['approval_status' => $data['approval_status']]);

        $message = $data['approval_status'] === 'approved'
            ? 'Company approved. It can now publish tasks.'
            : 'Company rejected. It cannot publish tasks.';

        return $this->success(['company' => $this->row($company->fresh()->loadCount('tasks')), 'stats' => $this->stats()], $message);
    }

    /** Suspend or reactivate a company account (separate from approval). */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['active', 'suspended'])]]);
        $company = User::companies()->findOrFail($id);

        if ($company->status === $data['status']) {
            return $this->error('This company account is already '.$data['status'].'.', 409);
        }

        $company->update(['status' => $data['status']]);
        if ($data['status'] === User::STATUS_SUSPENDED) {
            $company->revokeAccess();
        }

        $message = $data['status'] === 'suspended' ? 'Company account suspended.' : 'Company account reactivated.';

        return $this->success(['company' => $this->row($company->fresh()->loadCount('tasks')), 'stats' => $this->stats()], $message);
    }

    private function row(User $c): array
    {
        return [
            'id' => $c->id,
            'company_name' => $c->company_name ?: $c->name,
            'representative' => $c->fullName(),
            'email' => $c->email,
            'industry' => $c->company_industry,
            'logo_url' => $c->logoUrl(),
            'approval_status' => $c->approval_status,
            'status' => $c->status,
            'tasks_count' => $c->tasks_count ?? null,
            'created_at' => $this->iso($c->created_at),
        ];
    }

    private function stats(): array
    {
        return [
            'total' => User::companies()->count(),
            'approved' => User::companies()->where('approval_status', 'approved')->count(),
            'pending' => User::companies()->where('approval_status', 'pending')->count(),
            'rejected' => User::companies()->where('approval_status', 'rejected')->count(),
            'suspended' => User::companies()->where('status', 'suspended')->count(),
        ];
    }
}
