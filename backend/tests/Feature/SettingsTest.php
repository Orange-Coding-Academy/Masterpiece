<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_update_profile(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->putJson('/api/admin/settings/profile', [
            'first_name' => 'Sara', 'last_name' => 'Nasser', 'email' => 'sara@taskbridge.test', 'phone' => '+962 79 000 0000',
        ])->assertOk()->assertJsonPath('data.name', 'Sara Nasser');

        $this->assertSame('sara@taskbridge.test', $admin->fresh()->email);
    }

    public function test_password_change_requires_the_current_password(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->putJson('/api/admin/settings/password', [
            'current_password' => 'wrong', 'password' => 'NewSecret123', 'password_confirmation' => 'NewSecret123',
        ])->assertStatus(422)->assertJsonValidationErrors(['current_password']);

        $this->actingAs($admin)->putJson('/api/admin/settings/password', [
            'current_password' => 'password', 'password' => 'NewSecret123', 'password_confirmation' => 'NewSecret123',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewSecret123', $admin->fresh()->password));
    }
}
