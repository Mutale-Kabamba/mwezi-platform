<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\HealthReferral;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PartnerAndReviewerPortalsTest extends TestCase
{
    use RefreshDatabase;

    public function test_support_organization_user_redirects_and_navigates_all_5_tabs_and_exports(): void
    {
        $partner = User::factory()->create(['role' => 'community_partner']);

        CommunityServiceHub::create([
            'manager_user_id' => $partner->id,
            'organization_name' => 'Kabwata Youth Safe Space',
            'hub_type' => 'youth_center',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Plot 42 Burma Road',
            'latitude' => -15.436,
            'longitude' => 28.301,
            'contact_phone' => '+260977000111',
            'verification_status' => 'verified',
            'free_pads_qty' => 40,
            'emergency_kits_qty' => 15,
            'current_reusable_pads_stock' => 20,
        ]);

        // /dashboard redirects partner straight to /portal/partner
        $this->actingAs($partner)
            ->get(route('dashboard'))
            ->assertRedirect(route('portal.partner'));

        // All 4 Partner portal tabs load cleanly
        $this->actingAs($partner)
            ->get(route('portal.partner'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Partner/Overview'));

        $this->actingAs($partner)
            ->get(route('portal.partner.supplies'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Partner/Supplies'));

        $this->actingAs($partner)
            ->get(route('portal.partner.stock'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Partner/Stock'));

        $this->actingAs($partner)
            ->get(route('portal.partner.hub'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Partner/Hub'));

        // Hub PDF export works
        $pdf = $this->actingAs($partner)->get(route('portal.partner.reports.export', 'fulfillments') . '?format=pdf');
        $pdf->assertOk();
        $pdf->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_clinician_midwife_redirects_navigates_all_tabs_and_uses_estudio(): void
    {
        $clinician = User::factory()->create([
            'role' => 'health_reviewer',
            'hpcz_verification_status' => 'verified',
            'hpcz_registration_number' => 'HPCZ-2026-991',
            'clinical_specialty' => 'Registered Midwife',
        ]);

        $patient = User::factory()->create(['role' => 'primary_user', 'name' => 'Private Patient']);

        $clinicHub = CommunityServiceHub::create([
            'organization_name' => 'UTH Adolescent Clinic',
            'hub_type' => 'clinic',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Nationalist Road, Lusaka',
            'latitude' => -15.432,
            'longitude' => 28.313,
            'contact_phone' => '+260977000222',
            'verification_status' => 'verified',
        ]);

        HealthReferral::create([
            'user_id' => $patient->id,
            'hub_id' => $clinicHub->id,
            'referral_reason_category' => 'severe_pain',
            'notes' => 'Experiencing severe cramps.',
            'status' => 'generated',
            'is_anonymous_voucher' => true,
        ]);

        // /dashboard redirects clinician straight to /portal/reviewer
        $this->actingAs($clinician)
            ->get(route('dashboard'))
            ->assertRedirect(route('portal.reviewer'));

        // All 4 Clinician tabs load cleanly
        $this->actingAs($clinician)
            ->get(route('portal.reviewer'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Reviewer/Overview'));

        $this->actingAs($clinician)
            ->get(route('portal.reviewer.queue'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Portal/Reviewer/Queue'));

        // Care tab hides patient name when anonymous voucher is enabled
        $this->actingAs($clinician)
            ->get(route('portal.reviewer.care'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Portal/Reviewer/Care')
                ->where('referrals.0.patient_name', 'Anonymous Voucher')
            );

        // E-Studio tab auto-populates default categories and lets verified clinician publish directly
        $this->actingAs($clinician)
            ->get(route('portal.reviewer.estudio'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Portal/Reviewer/EStudio')
                ->has('categories', 7)
            );

        $cat = EducationalCategory::first();

        $this->actingAs($clinician)
            ->post(route('portal.reviewer.estudio.create'), [
                'item_type' => 'course',
                'category_id' => $cat->id,
                'title' => 'Midwife Guide to Severe Cramps',
                'format' => 'article',
                'summary' => 'Clinical triage guidance.',
                'body_content' => 'Seek clinical evaluation when pain prevents daily activity.',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('educational_resources', [
            'title' => 'Midwife Guide to Severe Cramps',
            'review_status' => 'approved',
        ]);
    }

    public function test_partner_can_update_primary_role_and_core_services(): void
    {
        $partner = User::factory()->create(['role' => 'community_partner']);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $partner->id,
            'organization_name' => 'Copperbelt Safe Space',
            'hub_type' => 'safe_space',
            'province' => 'Copperbelt',
            'district' => 'Kitwe',
            'address' => 'Kitwe Central',
            'latitude' => -12.8024,
            'longitude' => 28.2132,
            'contact_phone' => '+260977111222',
            'verification_status' => 'verified',
        ]);

        $this->actingAs($partner)
            ->patch(route('portal.partner.hub.update', $hub->id), [
                'organization_name' => 'Copperbelt Safe Space',
                'hub_type' => 'safe_space',
                'primary_role' => 'educator',
                'core_services' => [
                    'Free Disposable Pads',
                    'Menstrual Health Workshops',
                    'Health & Clinic Referrals',
                    'Peer Mentorship Circles',
                ],
                'province' => 'Copperbelt',
                'district' => 'Kitwe',
                'address' => 'Kitwe Central',
            ])
            ->assertRedirect();

        $hub->refresh();

        $this->assertSame('educator', $hub->primary_role);
        $this->assertContains('Peer Mentorship Circles', $hub->core_services);
        $this->assertTrue($hub->offers_free_pads);
        $this->assertTrue($hub->offers_health_referrals);
        $this->assertFalse($hub->offers_emergency_kits);
    }
}
