<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class VerifiedPartnersDirectoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_support_page_lists_only_verified_orgs_and_approved_individuals(): void
    {
        $this->seedPartners();

        $this->actingAs($this->primaryUser())
            ->get(route('support.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Support/Index')
                ->has('partners', 2)
                ->where('partners.0.name', 'Lusaka Dignity NGO')
                ->where('partners.0.kind', 'organization')
                ->where('partners.1.name', 'Mutale Banda')
                ->where('partners.1.kind', 'individual')
                ->where('partners.1.girls_supported', 5)
            );
    }

    public function test_partners_directory_groups_partners_by_category(): void
    {
        $this->seedPartners();

        $this->actingAs($this->primaryUser())
            ->get(route('support.partners'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Support/Partners')
                ->has('categories', 2)
                ->where('categories.0.key', 'ngo')
                ->where('categories.0.label', 'NGOs')
                ->has('categories.0.partners', 1)
                ->where('categories.1.key', 'individual')
                ->has('categories.1.partners', 1)
            );
    }

    public function test_admin_can_approve_and_remove_an_individual_listing_across_all_their_donations(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'onboarding_completed_at' => now()]);
        $first = $this->donation('Chanda Phiri');
        $second = $this->donation('Chanda Phiri');

        $this->actingAs($admin)
            ->patch(route('portal.admin.sponsors.listing', $first), ['listed' => true])
            ->assertRedirect();

        $this->assertNotNull($first->fresh()->listed_as_partner_at);
        $this->assertNotNull($second->fresh()->listed_as_partner_at);

        $this->actingAs($admin)
            ->patch(route('portal.admin.sponsors.listing', $second), ['listed' => false])
            ->assertRedirect();

        $this->assertNull($first->fresh()->listed_as_partner_at);
        $this->assertNull($second->fresh()->listed_as_partner_at);
    }

    public function test_anonymous_donations_cannot_be_listed(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'onboarding_completed_at' => now()]);
        $anonymous = $this->donation('Anonymous Donor');

        $this->actingAs($admin)
            ->patch(route('portal.admin.sponsors.listing', $anonymous), ['listed' => true])
            ->assertStatus(422);

        $this->assertNull($anonymous->fresh()->listed_as_partner_at);
    }

    public function test_non_admin_cannot_change_sponsor_listings(): void
    {
        $donation = $this->donation('Chanda Phiri');

        $this->actingAs($this->primaryUser())
            ->patch(route('portal.admin.sponsors.listing', $donation), ['listed' => true])
            ->assertForbidden();

        $this->assertNull($donation->fresh()->listed_as_partner_at);
    }

    private function seedPartners(): void
    {
        $this->hub('Lusaka Dignity NGO', 'verified');
        $this->hub('Pending Clinic', 'pending');
        $this->hub('Suspended School', 'suspended');

        $this->donation('Mutale Banda', listed: true, girlsSupported: 2);
        $this->donation('Mutale Banda', listed: true, girlsSupported: 3);
        $this->donation('Unapproved Donor');
    }

    private function primaryUser(): User
    {
        return User::factory()->create(['role' => 'primary_user', 'onboarding_completed_at' => now()]);
    }

    private function hub(string $name, string $status): CommunityServiceHub
    {
        return CommunityServiceHub::create([
            'organization_name' => $name,
            'hub_type' => str_contains($name, 'NGO') ? 'ngo' : (str_contains($name, 'Clinic') ? 'clinic' : 'school'),
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Cairo Road',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260977000222',
            'verification_status' => $status,
        ]);
    }

    private function donation(string $donorName, bool $listed = false, int $girlsSupported = 1): Donation
    {
        return Donation::create([
            'donor_name' => $donorName,
            'donation_type' => 'sponsor_a_girl_monthly',
            'amount_zmw' => 150,
            'girls_supported_count' => $girlsSupported,
            'payment_reference' => 'TEST-'.Str::upper(Str::random(10)),
            'payment_status' => 'completed',
            'listed_as_partner_at' => $listed ? now() : null,
        ]);
    }
}
