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
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\PublicController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| TaskBridge RESTful API  (prefix: /api)
|--------------------------------------------------------------------------
| Authentication: Laravel Sanctum, SPA/session mode (same-origin cookie + CSRF).
| Every response is JSON: { success, message, data } or { success:false, message, errors }.
*/

// ---------------- Public ----------------
Route::get('/categories', [PublicController::class, 'categories']);
Route::get('/commission-rules', [PublicController::class, 'commissionRules']);

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me'])->middleware('active');
    });
});

// ---------------- Admin (authenticated + active + admin role) ----------------
Route::prefix('admin')->middleware(['auth:sanctum', 'active', 'role:admin'])->group(function () {
    Route::get('/overview', [DashboardController::class, 'overview']);
    Route::get('/dashboard/charts', [DashboardController::class, 'charts']);
    Route::get('/dashboard/activities', [DashboardController::class, 'activities']);

    Route::get('/members', [MemberController::class, 'index']);
    Route::get('/members/{id}', [MemberController::class, 'show'])->whereNumber('id');
    Route::patch('/members/{id}/status', [MemberController::class, 'updateStatus'])->whereNumber('id');

    Route::get('/companies', [CompanyController::class, 'index']);
    Route::get('/companies/{id}', [CompanyController::class, 'show'])->whereNumber('id');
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

    // Static route before the dynamic {id} route.
    Route::get('/payments/summary', [PaymentController::class, 'summary']);
    Route::get('/payments', [PaymentController::class, 'index']);
    Route::get('/payments/{id}', [PaymentController::class, 'show'])->whereNumber('id');
    Route::post('/payments/{id}/payout', [PaymentController::class, 'payout'])->whereNumber('id');
    Route::post('/payments/{id}/confirm-received', [PaymentController::class, 'confirmReceived'])->whereNumber('id'); // demo only

    Route::get('/settings/profile', [SettingController::class, 'profile']);
    Route::put('/settings/profile', [SettingController::class, 'updateProfile']);
    Route::put('/settings/password', [SettingController::class, 'updatePassword']);
    Route::get('/settings/commissions', [SettingController::class, 'commissions']);
    Route::put('/settings/commissions', [SettingController::class, 'updateCommissions']);
});
