<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_get_401_from_admin_api(): void
    {
        $this->getJson('/api/admin/overview')->assertUnauthorized()->assertJsonPath('success', false);
        // Even without an Accept header the API answers with JSON, never a redirect.
        $this->get('/api/admin/overview')->assertUnauthorized();
    }

    public function test_members_and_companies_cannot_use_admin_api(): void
    {
        foreach (['member', 'company'] as $role) {
            $user = User::factory()->create(['role' => $role]);

            $this->actingAs($user)->getJson('/api/admin/members')->assertForbidden();
        }
    }

    public function test_suspended_admin_is_blocked(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'status' => 'suspended']);

        $this->actingAs($admin)->getJson('/api/admin/overview')->assertForbidden();
    }

    public function test_admin_dashboard_endpoints_return_json(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->getJson('/api/admin/overview')->assertOk()->assertJsonStructure(['data' => ['members', 'companies', 'tasks', 'finance']]);
        foreach (['7d', '30d', '90d', 'year'] as $range) {
            $this->actingAs($admin)->getJson('/api/admin/dashboard/charts?range='.$range)->assertOk()->assertJsonStructure(['data' => ['labels', 'financial', 'task_status']]);
        }
        $this->actingAs($admin)->getJson('/api/admin/dashboard/activities')->assertOk();
    }

    public function test_member_can_read_own_account_state(): void
    {
        $member = User::factory()->create(['role' => 'member']);
        $this->actingAs($member)->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.account_state', 'member_active');
    }

    public function test_api_responses_never_expose_password_hashes(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'member']);

        $json = $this->actingAs($admin)->getJson('/api/admin/members/'.$member->id)->assertOk()->getContent();
        $this->assertStringNotContainsString('password', $json);
        $this->assertStringNotContainsString('remember_token', $json);
    }
}
