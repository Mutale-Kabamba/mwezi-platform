<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SupportOrganizationRegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_support_organization_can_register_with_coordinator_and_maps_details(): void
    {
        $response = $this->post('/register', [
            'role' => 'community_partner',
            'name' => 'Livingstone Youth Support Hub',
            'organization_name' => 'Livingstone Youth Support Hub',
            'email' => 'coord@livingstonehub.org',
            'phone' => '+260977123456',
            'hub_type' => 'faith_based',
            'province' => 'Southern',
            'district' => 'Livingstone',
            'google_maps_url' => 'https://www.google.com/maps/@-17.8419,25.8544,15z',
            'address' => 'https://www.google.com/maps/@-17.8419,25.8544,15z',
            'password' => 'Str0ng!Pass#2026',
            'password_confirmation' => 'Str0ng!Pass#2026',
        ]);

        $response->assertRedirect(route('dashboard', absolute: false));

        $user = User::where('email', 'coord@livingstonehub.org')->first();
        $this->assertNotNull($user);
        $this->assertEquals('community_partner', $user->role);
        $this->assertEquals('+260977123456', $user->phone);
        $this->assertEquals('Southern', $user->province);
        $this->assertEquals('Livingstone', $user->district);
        $this->assertNotNull($user->onboarding_completed_at);

        $hub = CommunityServiceHub::where('manager_user_id', $user->id)->first();
        $this->assertNotNull($hub);
        $this->assertEquals('Livingstone Youth Support Hub', $hub->organization_name);
        $this->assertEquals('faith_based', $hub->hub_type);
        $this->assertEquals('Southern', $hub->province);
        $this->assertEquals('Livingstone', $hub->district);
        $this->assertEquals('https://www.google.com/maps/@-17.8419,25.8544,15z', $hub->google_maps_url);
        $this->assertEquals('coord@livingstonehub.org', $hub->coordinator_email);
        $this->assertEquals('+260977123456', $hub->contact_phone);
        $this->assertEqualsWithDelta(-17.8419, $hub->latitude, 0.0005);
        $this->assertEqualsWithDelta(25.8544, $hub->longitude, 0.0005);

        // Legacy Step 2 route redirects straight to dashboard
        $this->actingAs($user)
            ->get(route('onboarding.wizard'))
            ->assertRedirect(route('dashboard'));
    }

    public function test_user_can_enable_and_disable_four_digit_pin_in_settings(): void
    {
        $user = User::factory()->create(['role' => 'primary_user', 'pin_code_hash' => null]);

        $this->actingAs($user)
            ->post(route('profile.pin'), ['pin' => '4829'])
            ->assertRedirect(route('profile.edit'));

        $this->assertNotNull($user->fresh()->pin_code_hash);

        $this->actingAs($user)
            ->post(route('profile.pin'), ['remove_pin' => true])
            ->assertRedirect(route('profile.edit'));

        $this->assertNull($user->fresh()->pin_code_hash);
    }
}
