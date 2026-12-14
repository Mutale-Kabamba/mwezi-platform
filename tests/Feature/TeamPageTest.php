<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TeamPageTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_can_view_mwezi_team_page(): void
    {
        $response = $this->get(route('team'));

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Team'));
    }

    public function test_authenticated_user_can_view_mwezi_team_page(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get(route('team'));

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Team'));
    }
}
