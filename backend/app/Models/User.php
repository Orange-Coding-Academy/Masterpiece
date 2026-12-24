<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * One users table for every account type.
 *  - role "admin"   : platform administrator
 *  - role "member"  : student or recent graduate
 *  - role "company" : company account (needs admin approval)
 * "status" (active / suspended) and "approval_status" (pending / approved / rejected)
 * are kept independent on purpose.
 */
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';
    public const ROLE_MEMBER = 'member';
    public const ROLE_COMPANY = 'company';

    public const STATUS_ACTIVE = 'active';
    public const STATUS_SUSPENDED = 'suspended';

    public const APPROVAL_PENDING = 'pending';
    public const APPROVAL_APPROVED = 'approved';
    public const APPROVAL_REJECTED = 'rejected';

    /** Same defaults as the database columns, so new models are consistent before saving. */
    protected $attributes = [
        'role' => self::ROLE_MEMBER,
        'status' => self::STATUS_ACTIVE,
        'approval_status' => self::APPROVAL_APPROVED,
    ];

    protected $fillable = [
        'first_name',
        'last_name',
        'name',
        'email',
        'password',
        'phone',
        'role',
        'status',
        'approval_status',
        'company_name',
        'company_industry',
        'company_website',
        'company_description',
        'company_logo',
        'university',
        'major',
        'graduation_year',
        'bio',
        'avatar',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'stripe_account_id',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'graduation_year' => 'integer',
        ];
    }

    /* ----------------------------------------------------------------- */
    /* Relationships                                                      */
    /* ----------------------------------------------------------------- */

    /** Tasks published by a company account. */
    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'company_id');
    }

    /** Tasks a student (member) has been selected for. */
    public function assignedTasks(): HasMany
    {
        return $this->hasMany(Task::class, 'assigned_student_id');
    }

    /** Applications submitted by a student. */
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class, 'student_id');
    }

    /** Training opportunities posted by a company account. */
    public function trainings(): HasMany
    {
        return $this->hasMany(Training::class, 'company_id');
    }

    /** Training applications sent by a student. */
    public function trainingApplications(): HasMany
    {
        return $this->hasMany(TrainingApplication::class, 'student_id');
    }

    public function portfolio(): HasOne
    {
        return $this->hasOne(Portfolio::class, 'student_id');
    }

    /** Payments a company has made for its tasks. */
    public function companyPayments(): HasMany
    {
        return $this->hasMany(Payment::class, 'company_id');
    }

    /** Payments where this student is the payee. */
    public function studentPayments(): HasMany
    {
        return $this->hasMany(Payment::class, 'student_id');
    }

    /* ----------------------------------------------------------------- */
    /* Scopes                                                             */
    /* ----------------------------------------------------------------- */

    public function scopeMembers(Builder $query): Builder
    {
        return $query->where('role', self::ROLE_MEMBER);
    }

    public function scopeCompanies(Builder $query): Builder
    {
        return $query->where('role', self::ROLE_COMPANY);
    }

    /* ----------------------------------------------------------------- */
    /* Helpers                                                            */
    /* ----------------------------------------------------------------- */

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function isMember(): bool
    {
        return $this->role === self::ROLE_MEMBER;
    }

    public function isCompany(): bool
    {
        return $this->role === self::ROLE_COMPANY;
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    /** A company can publish tasks only when it is active AND approved. */
    public function canPublishTasks(): bool
    {
        return $this->isCompany() && $this->isActive() && $this->approval_status === self::APPROVAL_APPROVED;
    }

    public function fullName(): string
    {
        $full = trim(($this->first_name ?? '').' '.($this->last_name ?? ''));

        return $full !== '' ? $full : (string) $this->name;
    }

    /** Public URL of a stored file (avatar / logo) or null. */
    public static function fileUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return asset('storage/'.ltrim($path, '/'));
    }

    public function avatarUrl(): ?string
    {
        return self::fileUrl($this->avatar);
    }

    public function logoUrl(): ?string
    {
        return self::fileUrl($this->company_logo);
    }

    /** Short machine-readable description of the account situation. */
    public function accountState(): string
    {
        if (! $this->isActive()) {
            return 'suspended';
        }
        if ($this->isAdmin()) {
            return 'admin';
        }
        if ($this->isCompany()) {
            return 'company_'.$this->approval_status; // company_pending | company_approved | company_rejected
        }

        return 'member_active';
    }

    /**
     * Signs the user out everywhere by deleting all of their API tokens.
     * Used when an account is suspended.
     */
    public function revokeAccess(): void
    {
        $this->tokens()->delete();
    }

    /** Safe public representation (never includes password or tokens). */
    public function toSafeArray(): array
    {
        return [
            'id' => $this->id,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'name' => $this->name,
            'full_name' => $this->fullName(),
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            'status' => $this->status,
            'approval_status' => $this->approval_status,
            'company_name' => $this->company_name,
            'avatar_url' => $this->avatarUrl(),
            'logo_url' => $this->logoUrl(),
            'account_state' => $this->accountState(),
            'created_at' => optional($this->created_at)->toIso8601String(),
        ];
    }
}
