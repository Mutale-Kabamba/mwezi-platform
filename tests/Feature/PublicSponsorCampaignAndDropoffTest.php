<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\SponsorshipCampaign;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PublicSponsorCampaignAndDropoffTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_sponsor_page_only_returns_active_campaigns(): void
    {
        $activeOne = SponsorshipCampaign::create([
            'title' => 'Lusaka Girls Dignity Drive',
            'description' => 'Reusable pads for Lusaka schools.',
            'target_amount_zmw' => 50000,
            'raised_amount_zmw' => 10000,
            'target_girls_count' => 300,
            'active' => true,
        ]);

        $activeTwo = SponsorshipCampaign::create([
            'title' => 'Copperbelt School Kits',
            'description' => 'Emergency kits for Ndola & Kitwe.',
            'target_amount_zmw' => 30000,
            'raised_amount_zmw' => 5000,
            'target_girls_count' => 200,
            'active' => true,
        ]);

        SponsorshipCampaign::create([
            'title' => 'Archived Past Campaign',
            'description' => 'Should not show.',
            'target_amount_zmw' => 10000,
            'raised_amount_zmw' => 10000,
            'target_girls_count' => 50,
            'active' => false,
        ]);

        $response = $this->get(route('public.sponsor'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Support/Sponsor')
            ->has('campaigns', 2)
            ->where('campaigns', fn ($items) => collect($items)->pluck('id')->sort()->values()->all() === [$activeOne->id, $activeTwo->id])
        );
    }

    public function test_guest_material_dropoff_pledge_and_hub_confirmation_syncs_to_database(): void
    {
        $campaign = SponsorshipCampaign::create([
            'title' => 'Southern Province Pads Campaign',
            'description' => 'Physical supplies for rural schools.',
            'target_amount_zmw' => 40000,
            'raised_amount_zmw' => 0,
            'target_girls_count' => 250,
            'active' => true,
        ]);

        $partnerUser = User::factory()->create([
            'role' => 'community_partner',
            'name' => 'Choma School Coordinator',
        ]);

        $otherPartner = User::factory()->create([
            'role' => 'community_partner',
            'name' => 'Other Hub Coordinator',
        ]);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $partnerUser->id,
            'organization_name' => 'Choma Girls Secondary Hub',
            'hub_type' => 'school',
            'province' => 'Southern',
            'district' => 'Choma',
            'address' => 'Plot 14 Livingstone Rd, Choma',
            'latitude' => -16.8089,
            'longitude' => 26.9875,
            'contact_phone' => '+260977111222',
            'verification_status' => 'verified',
            'current_reusable_pads_stock' => 10,
            'free_pads_qty' => 25,
            'emergency_kits_qty' => 5,
        ]);

        // 1. Guest submits a physical material donation linked to the campaign and nearest hub
        $storeResponse = $this->post(route('public.sponsor.store'), [
            'resource_category' => 'materials',
            'campaign_id' => $campaign->id,
            'item_description' => 'Reusable Washable Pad Packs',
            'quantity' => 20,
            'unit' => 'packs',
            'target_hub_id' => $hub->id,
            'donor_name' => 'Chileshe Mwamba',
            'donor_email' => 'chileshe@example.com',
            'donor_phone' => '0971234567',
        ]);

        $storeResponse->assertRedirect(route('public.sponsor'));
        $storeResponse->assertSessionHas('dropoff_pledge');

        $donation = Donation::first();
        $this->assertNotNull($donation);
        $this->assertEquals($campaign->id, $donation->campaign_id);
        $this->assertEquals($hub->id, $donation->target_hub_id);
        $this->assertEquals('materials', $donation->resource_category);
        $this->assertEquals('pending', $donation->payment_status);
        $this->assertEquals('awaiting_dropoff', $donation->dropoff_status);
        $this->assertStringStartsWith('MWZ-DROP-', $donation->dropoff_code);

        // Before confirmation, it must NOT appear in recentDonations on the public sponsor page
        $this->get(route('public.sponsor'))
            ->assertInertia(fn (Assert $page) => $page->has('recentDonations', 0));

        // 2. Unrelated partner cannot confirm this hub's drop-off
        $this->actingAs($otherPartner)
            ->post(route('portal.partner.donations.confirm', $donation))
            ->assertForbidden();

        // 3. Assigned Hub/School/NGO confirms receipt of drop-off
        $confirmResponse = $this->actingAs($partnerUser)
            ->post(route('portal.partner.donations.confirm', $donation));

        $confirmResponse->assertRedirect();

        $donation->refresh();
        $hub->refresh();

        $this->assertEquals('confirmed', $donation->dropoff_status);
        $this->assertEquals('completed', $donation->payment_status);
        $this->assertEquals($partnerUser->id, $donation->confirmed_by_user_id);
        $this->assertNotNull($donation->confirmed_at);
        $this->assertEquals(30, $hub->current_reusable_pads_stock); // 10 + 20 synced!

        $this->assertDatabaseHas('me_impact_events', [
            'event_type' => 'material_donation_confirmed',
            'province' => 'Southern',
        ]);

        // 4. After confirmation, it now appears on the public sponsor page Dignity Roll
        $this->get(route('public.sponsor'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('recentDonations', 1)
                ->where('recentDonations.0.id', $donation->id)
                ->where('recentDonations.0.donor_name', 'Chileshe Mwamba')
            );
    }

    public function test_guest_can_pledge_other_resources_for_a_specific_campaign(): void
    {
        $campaign = SponsorshipCampaign::create([
            'title' => 'School Hygiene Awareness',
            'description' => 'Workshops and IEC booklets.',
            'target_amount_zmw' => 25000,
            'raised_amount_zmw' => 0,
            'target_girls_count' => 150,
            'active' => true,
        ]);

        $response = $this->post(route('public.sponsor.store'), [
            'resource_category' => 'other_resources',
            'campaign_id' => $campaign->id,
            'item_description' => 'Printed Menstrual Health Booklets / IEC Materials',
            'quantity' => 100,
            'unit' => 'copies',
            'donor_name' => 'Zambia Youth Press',
            'donor_phone' => '0961234567',
        ]);

        $response->assertRedirect(route('public.sponsor'));

        $this->assertDatabaseHas('donations', [
            'campaign_id' => $campaign->id,
            'resource_category' => 'other_resources',
            'item_description' => 'Printed Menstrual Health Booklets / IEC Materials',
            'quantity' => 100,
            'unit' => 'copies',
            'dropoff_status' => 'awaiting_dropoff',
        ]);
    }
}
