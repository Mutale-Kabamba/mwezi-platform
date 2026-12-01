<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ParentChildrenFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_registers_with_children_count_creates_under_15_child_and_child_logs_in_with_parent_email_and_code(): void
    {
        // 1. Parent / Guardian registers with children_count (no child age group form required)
        $this->post('/register', [
            'name' => 'Grace Mwansa',
            'email' => 'grace.mwansa@example.com',
            'password' => 'ParentPass123!',
            'password_confirmation' => 'ParentPass123!',
            'role' => 'parent_guardian',
            'gender' => 'female',
            'has_personal_cycle' => true,
            'children_count' => 2,
            'province' => 'Lusaka',
            'district' => 'Lusaka',
        ])->assertRedirect();

        $parent = User::where('email', 'grace.mwansa@example.com')->firstOrFail();
        $this->assertSame('trusted_contact', $parent->role);
        $this->assertSame(2, $parent->children_count);
        $this->assertTrue($parent->has_personal_cycle);

        // 2. Inside Manage Children, parent creates an under-15 child on cycles with access code
        $this->actingAs($parent)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Mutale Mwansa',
                'child_age' => 13,
                'has_started_period' => true,
                'child_code' => '482910',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $child = User::where('name', 'Mutale Mwansa')->firstOrFail();
        $this->assertSame('primary_user', $child->role);
        $this->assertTrue($child->has_personal_cycle);

        // 3. Parent dashboard includes the child on cycles for the sliding tracker carousel
        $this->actingAs($parent)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('companionCareSummaries.0.primary_name', 'Mutale Mwansa')
                ->where('companionCareSummaries.0.has_started_period', true)
            );

        // 4. Child signs in on /login using the parent's exact same email + the child's code as password
        Auth::logout();

        $this->post('/login', [
            'email' => 'grace.mwansa@example.com',
            'password' => '482910',
        ])->assertRedirect(route('dashboard', absolute: false));

        $this->assertAuthenticatedAs($child);
    }
}
