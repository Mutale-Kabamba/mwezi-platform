<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_list_filter_create_edit_reset_password_and_delete_users(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create([
            'name' => 'Chanda Banda',
            'role' => 'primary_user',
            'province' => 'Lusaka',
            'district' => 'Chongwe',
        ]);

        // Non-admin blocked
        $this->actingAs($member)->get(route('portal.admin.users'))->assertForbidden();

        // Admin views & searches users
        $this->actingAs($admin)
            ->get(route('portal.admin.users', ['role' => 'primary_user', 'search' => 'Chanda']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Portal/Admin/Users')
                ->has('users', 1)
                ->where('users.0.name', 'Chanda Banda')
            );

        // Admin creates a new user
        $this->actingAs($admin)
            ->post(route('portal.admin.users.store'), [
                'name' => 'Dr. Mutale Phiri',
                'role' => 'health_reviewer',
                'email' => 'mutale.phiri@example.com',
                'province' => 'Copperbelt',
                'district' => 'Ndola',
                'password' => 'TempPass123!',
            ])
            ->assertRedirect();

        $created = User::where('email', 'mutale.phiri@example.com')->firstOrFail();
        $this->assertSame('health_reviewer', $created->role);

        // Admin edits role & grants portal permissions
        $this->actingAs($admin)
            ->patch(route('portal.admin.users.update', $created->id), [
                'name' => 'Dr. Mutale Phiri',
                'email' => 'mutale.phiri@example.com',
                'role' => 'health_reviewer',
                'primary_track' => 'clinician_midwife',
                'credential_verification_status' => 'approved',
                'portal_permissions' => ['create_courses', 'review_approve_content'],
            ])
            ->assertRedirect();

        $created->refresh();
        $this->assertTrue($created->hasPortalPermission('review_approve_content'));

        // Admin resets password
        $this->actingAs($admin)
            ->post(route('portal.admin.users.reset-password', $created->id), [
                'password' => 'NewSecurePass99!',
            ])
            ->assertRedirect();

        $created->refresh();
        $this->assertTrue(Hash::check('NewSecurePass99!', $created->password));

        // Admin cannot demote self or delete self
        $this->actingAs($admin)
            ->patch(route('portal.admin.users.update', $admin->id), [
                'name' => $admin->name,
                'role' => 'primary_user',
            ])
            ->assertSessionHasErrors('role');

        $this->actingAs($admin)
            ->delete(route('portal.admin.users.destroy', $admin->id))
            ->assertForbidden();

        // Admin deletes another user
        $this->actingAs($admin)
            ->delete(route('portal.admin.users.destroy', $member->id))
            ->assertRedirect();

        $this->assertDatabaseMissing('users', ['id' => $member->id]);
    }
}
