<?php

use App\Http\Controllers\Api\Admin\ApplicationController;
use App\Http\Controllers\Api\Admin\CategoryController;
use App\Http\Controllers\Api\Admin\CompanyController;
use App\Http\Controllers\Api\Admin\DashboardController;
use App\Http\Controllers\Api\Admin\MemberController;
use App\Http\Controllers\Api\Admin\PaymentController;
use App\Http\Controllers\Api\Admin\SettingController;
use App\Http\Controllers\Api\Admin\SkillController;
use App\Http\Controllers\Api\Admin\TaskController;
use App\Http\Controllers\Api\Admin\TrainingController as AdminTrainingController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\Company;
use App\Http\Controllers\Api\Member;
use App\Http\Controllers\Api\MessageController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PublicController;
use App\Http\Controllers\Api\StripeWebhookController;
use App\Http\Controllers\Api\TrainingController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| TaskBridge RESTful API  (prefix: /api)
|--------------------------------------------------------------------------
| Authentication: Laravel Sanctum API tokens, sent as "Authorization: Bearer <token>".
| Every response is JSON: { success, message, data } or { success:false, message, errors }.
*/

// ---------------- Public ----------------
Route::get('/categories', [PublicController::class, 'categories']);
Route::get('/commission-rules', [PublicController::class, 'commissionRules']);
Route::get('/tasks', [PublicController::class, 'tasks']);
Route::get('/tasks/filters', [PublicController::class, 'taskFilters']);
Route::get('/tasks/{slug}', [PublicController::class, 'task']);
Route::get('/trainings', [TrainingController::class, 'index']);
Route::get('/trainings/filters', [TrainingController::class, 'filters']);
Route::get('/trainings/{slug}', [TrainingController::class, 'show']);
Route::get('/portfolios/{slug}', [Member\PortfolioController::class, 'publicShow']);

// Stripe calls this by itself after a payment (checked with the Stripe signature).
Route::post('/stripe/webhook', [StripeWebhookController::class, 'handle']);

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/admin/login', [AuthController::class, 'adminLogin'])->middleware('throttle:login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me'])->middleware('active');
    });
});

// ---------------- Admin (authenticated + active + admin role) ----------------
Route::prefix('admin')->middleware(['auth:sanctum', 'active', 'role:admin'])->group(function () {
    Route::get('/overview', [DashboardController::class, 'overview']);
    Route::get('/dashboard/charts', [DashboardController::class, 'charts']);

    Route::get('/members', [MemberController::class, 'index']);
    Route::post('/members', [MemberController::class, 'store']);
    Route::get('/members/{id}', [MemberController::class, 'show'])->whereNumber('id');
    Route::put('/members/{id}', [MemberController::class, 'update'])->whereNumber('id');
    Route::patch('/members/{id}/status', [MemberController::class, 'updateStatus'])->whereNumber('id');

    Route::get('/companies', [CompanyController::class, 'index']);
    Route::post('/companies', [CompanyController::class, 'store']);
    Route::get('/companies/{id}', [CompanyController::class, 'show'])->whereNumber('id');
    Route::put('/companies/{id}', [CompanyController::class, 'update'])->whereNumber('id');
    Route::patch('/companies/{id}/approval', [CompanyController::class, 'updateApproval'])->whereNumber('id');
    Route::patch('/companies/{id}/status', [CompanyController::class, 'updateStatus'])->whereNumber('id');

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/categories', [CategoryController::class, 'store']);
    Route::get('/categories/{id}', [CategoryController::class, 'show'])->whereNumber('id');
    Route::put('/categories/{id}', [CategoryController::class, 'update'])->whereNumber('id');
    Route::delete('/categories/{id}', [CategoryController::class, 'destroy'])->whereNumber('id');

    Route::get('/skills', [SkillController::class, 'index']);
    Route::post('/skills', [SkillController::class, 'store']);
    Route::get('/skills/{id}', [SkillController::class, 'show'])->whereNumber('id');
    Route::put('/skills/{id}', [SkillController::class, 'update'])->whereNumber('id');
    Route::delete('/skills/{id}', [SkillController::class, 'destroy'])->whereNumber('id');

    Route::get('/tasks', [TaskController::class, 'index']);
    Route::get('/tasks/{id}', [TaskController::class, 'show'])->whereNumber('id');

    Route::get('/applications', [ApplicationController::class, 'index']);
    Route::get('/applications/{id}', [ApplicationController::class, 'show'])->whereNumber('id');

    Route::get('/trainings', [AdminTrainingController::class, 'index']);
    Route::get('/trainings/{id}', [AdminTrainingController::class, 'show'])->whereNumber('id');
    Route::patch('/trainings/{id}/status', [AdminTrainingController::class, 'updateStatus'])->whereNumber('id');
    Route::delete('/trainings/{id}', [AdminTrainingController::class, 'destroy'])->whereNumber('id');

    // Static route before the dynamic {id} route.
    Route::get('/payments/summary', [PaymentController::class, 'summary']);
    Route::get('/payments', [PaymentController::class, 'index']);
    Route::get('/payments/{id}', [PaymentController::class, 'show'])->whereNumber('id');
    Route::post('/payments/{id}/payout', [PaymentController::class, 'payout'])->whereNumber('id');

    Route::get('/settings/profile', [SettingController::class, 'profile']);
    Route::put('/settings/profile', [SettingController::class, 'updateProfile']);
    Route::put('/settings/password', [SettingController::class, 'updatePassword']);
    Route::get('/settings/commissions', [SettingController::class, 'commissions']);
    Route::put('/settings/commissions', [SettingController::class, 'updateCommissions']);
});

// ---------------- Notifications (any signed-in user) ----------------
Route::prefix('messages')->middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/', [MessageController::class, 'index']);
    Route::get('/unread-count', [MessageController::class, 'unreadCount']);
    Route::get('/contacts', [MessageController::class, 'contacts']);
    Route::post('/', [MessageController::class, 'store'])->middleware('throttle:30,1');
    Route::get('/{id}', [MessageController::class, 'show'])->whereNumber('id');
    Route::post('/{id}/reply', [MessageController::class, 'reply'])->whereNumber('id')->middleware('throttle:60,1');
});

Route::prefix('notifications')->middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/', [NotificationController::class, 'index']);
    Route::get('/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('/{id}/read', [NotificationController::class, 'markAsRead']);
});

// ---------------- Member / student (authenticated + active + member role) ----------------
Route::prefix('member')->middleware(['auth:sanctum', 'active', 'role:member'])->group(function () {
    Route::get('/dashboard', [Member\DashboardController::class, 'index']);

    // My tasks
    Route::get('/tasks', [Member\TaskController::class, 'index']);
    Route::get('/tasks/{id}', [Member\TaskController::class, 'show'])->whereNumber('id');
    Route::post('/tasks/{id}/plan', [Member\TaskController::class, 'plan'])->whereNumber('id')->middleware('throttle:ai-review');
    Route::post('/tasks/{id}/submit', [Member\SubmissionController::class, 'submit'])->whereNumber('id');

    // My applications
    Route::get('/apply/{taskId}', [Member\ApplicationController::class, 'form'])->whereNumber('taskId');
    Route::get('/applications', [Member\ApplicationController::class, 'index']);
    Route::post('/applications', [Member\ApplicationController::class, 'store']);
    Route::get('/applications/{id}', [Member\ApplicationController::class, 'show'])->whereNumber('id');
    Route::put('/applications/{id}', [Member\ApplicationController::class, 'update'])->whereNumber('id');
    Route::delete('/applications/{id}', [Member\ApplicationController::class, 'destroy'])->whereNumber('id');

    // Trainings
    Route::get('/trainings/{id}/apply', [Member\TrainingController::class, 'form'])->whereNumber('id');
    Route::post('/trainings/{id}/apply', [Member\TrainingController::class, 'apply'])->whereNumber('id');
    Route::get('/training-applications', [Member\TrainingController::class, 'index']);
    Route::delete('/training-applications/{id}', [Member\TrainingController::class, 'destroy'])->whereNumber('id');

    // Profile, payments and the Stripe payout account
    Route::get('/profile', [Member\ProfileController::class, 'show']);
    Route::put('/profile', [Member\ProfileController::class, 'update']);
    Route::put('/profile/password', [Member\ProfileController::class, 'updatePassword']);
    Route::get('/payments', [Member\ProfileController::class, 'payments']);
    Route::post('/payout/connect', [Member\ProfileController::class, 'connectPayout']);
    Route::get('/payout/status', [Member\ProfileController::class, 'payoutStatus']);
    Route::post('/payout/dashboard', [Member\ProfileController::class, 'payoutDashboard']);

    // Portfolio
    Route::get('/portfolio', [Member\PortfolioController::class, 'show']);
    Route::put('/portfolio', [Member\PortfolioController::class, 'update']);
});

// ---------------- Company (authenticated + active + company role) ----------------
Route::prefix('company')->middleware(['auth:sanctum', 'active', 'role:company'])->group(function () {
    Route::get('/dashboard', [Company\DashboardController::class, 'index']);

    Route::get('/tasks', [Company\TaskController::class, 'index']);
    Route::get('/tasks/options', [Company\TaskController::class, 'options']);
    Route::post('/tasks', [Company\TaskController::class, 'store']);
    Route::get('/tasks/{id}', [Company\TaskController::class, 'show'])->whereNumber('id');
    Route::put('/tasks/{id}', [Company\TaskController::class, 'update'])->whereNumber('id');
    Route::delete('/tasks/{id}', [Company\TaskController::class, 'destroy'])->whereNumber('id');

    Route::get('/applications', [Company\ApplicationController::class, 'index']);
    Route::get('/applications/{id}', [Company\ApplicationController::class, 'show'])->whereNumber('id');
    Route::post('/applications/{id}/accept', [Company\ApplicationController::class, 'accept'])->whereNumber('id');
    Route::post('/applications/{id}/reject', [Company\ApplicationController::class, 'reject'])->whereNumber('id');

    Route::get('/reviews', [Company\ReviewController::class, 'index']);
    Route::get('/reviews/{taskId}', [Company\ReviewController::class, 'show'])->whereNumber('taskId');
    Route::post('/reviews/{taskId}/analyze', [Company\ReviewController::class, 'analyze'])->whereNumber('taskId')->middleware('throttle:ai-review');
    Route::post('/reviews/{taskId}/changes', [Company\ReviewController::class, 'requestChanges'])->whereNumber('taskId');
    Route::post('/reviews/{taskId}/pay', [Company\ReviewController::class, 'pay'])->whereNumber('taskId');

    Route::get('/trainings', [Company\TrainingController::class, 'index']);
    Route::post('/trainings', [Company\TrainingController::class, 'store']);
    Route::get('/trainings/{id}', [Company\TrainingController::class, 'show'])->whereNumber('id');
    Route::put('/trainings/{id}', [Company\TrainingController::class, 'update'])->whereNumber('id');
    Route::delete('/trainings/{id}', [Company\TrainingController::class, 'destroy'])->whereNumber('id');
    Route::post('/training-applications/{id}/accept', [Company\TrainingController::class, 'accept'])->whereNumber('id');
    Route::post('/training-applications/{id}/reject', [Company\TrainingController::class, 'reject'])->whereNumber('id');
    Route::post('/training-applications/{id}/complete', [Company\TrainingController::class, 'complete'])->whereNumber('id');

    Route::get('/payments', [Company\PaymentController::class, 'index']);
    Route::post('/payments/confirm', [Company\PaymentController::class, 'confirm']);

    Route::get('/account', [Company\AccountController::class, 'show']);
    Route::put('/account', [Company\AccountController::class, 'update']);
    Route::put('/account/password', [Company\AccountController::class, 'updatePassword']);
});
