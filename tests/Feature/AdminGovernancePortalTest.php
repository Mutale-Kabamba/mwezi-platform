<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\EducationalCategory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminGovernancePortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_access_all_admin_tabs_and_perform_governance_actions(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin', 'onboarding_completed_at' => now()]);
        $primary = User::factory()->create(['role' => 'primary_user', 'onboarding_completed_at' => now()]);
        $hub = CommunityServiceHub::create([
            'organization_name' => 'Chipata Girls Support Hub',
            'hub_type' => 'ngo',
            'province' => 'Eastern',
            'district' => 'Chipata',
            'address' => 'Great East Road',
            'latitude' => -13.6333,
            'longitude' => 32.6500,
            'contact_phone' => '+260977000111',
            'verification_status' => 'pending',
        ]);
        $category = EducationalCategory::create([
            'name' => 'Cycle Basics',
            'slug' => 'cycle-basics',
            'sort_order' => 1,
        ]);

        // Non-admin blocked
        $this->actingAs($primary)->get('/portal/admin/partners')->assertForbidden();
        $this->actingAs($primary)->get('/portal/admin/review')->assertForbidden();
        $this->actingAs($primary)->get('/portal/admin/reports')->assertForbidden();

        // Admin redirected from /dashboard to /portal/admin
        $this->actingAs($admin)->get('/dashboard')->assertRedirect(route('portal.admin'));

        // All 4 Admin pages render 200
        $this->actingAs($admin)->get('/portal/admin')->assertOk();
        $this->actingAs($admin)->get('/portal/admin/partners')->assertOk();
        $this->actingAs($admin)->get('/portal/admin/review')->assertOk();
        $this->actingAs($admin)->get('/portal/admin/reports')->assertOk();

        // Log Materials donation
        $this->actingAs($admin)->post(route('portal.admin.donations.store'), [
            'resource_category' => 'materials',
            'donor_name' => 'Zambia Dignity Trust',
            'item_description' => 'Reusable Cloth Pad Kits',
            'quantity' => 200,
            'unit' => 'kits',
            'target_hub_id' => $hub->id,
        ])->assertRedirect();
        $this->assertDatabaseHas('donations', [
            'donor_name' => 'Zambia Dignity Trust',
            'resource_category' => 'materials',
            'quantity' => 200,
        ]);

        // Approve Hub + Upload MOU + Log Communication
        $this->actingAs($admin)->patch(route('portal.admin.hubs.status', $hub->id), [
            'verification_status' => 'verified',
        ])->assertRedirect();
        $this->assertEquals('verified', $hub->fresh()->verification_status);

        $this->actingAs($admin)->post(route('portal.admin.mous.store'), [
            'hub_id' => $hub->id,
            'title' => '2026 Distribution MOU',
            'status' => 'active',
            'document' => UploadedFile::fake()->create('mou.pdf', 120, 'application/pdf'),
        ])->assertRedirect();
        $this->assertDatabaseHas('partner_mous', ['title' => '2026 Distribution MOU', 'status' => 'active']);

        $this->actingAs($admin)->post(route('portal.admin.communications.store'), [
            'hub_id' => $hub->id,
            'channel' => 'whatsapp',
            'subject' => 'Q4 Pad Dispatch Confirmed',
        ])->assertRedirect();
        $this->assertDatabaseHas('partner_communications', ['subject' => 'Q4 Pad Dispatch Confirmed']);

        // Admin direct Learning Content upload
        $this->actingAs($admin)->post(route('portal.admin.learning.upload'), [
            'category_id' => $category->id,
            'title' => 'Safe Pad Hygiene Guide',
            'format' => 'article',
            'summary' => 'Quick hygiene guide.',
            'body_content' => 'Wash hands and dry reusable pads in sunlight.',
            'read_time_minutes' => 4,
            'is_featured' => true,
        ])->assertRedirect();
        $this->assertDatabaseHas('educational_resources', [
            'title' => 'Safe Pad Hygiene Guide',
            'review_status' => 'approved',
        ]);

        // House Rule + Document + CSV Report Export
        $this->actingAs($admin)->post(route('portal.admin.rules.store'), [
            'category' => 'report_desk',
            'title' => '24h Safeguarding Escalation',
            'body' => 'All urgent cases must be escalated within 24 hours.',
        ])->assertRedirect();
        $this->assertDatabaseHas('house_rules', ['category' => 'report_desk', 'title' => '24h Safeguarding Escalation']);

        $this->actingAs($admin)->post(route('portal.admin.documents.store'), [
            'title' => 'Mwezi SOP Handbook',
            'category' => 'sop',
            'file' => UploadedFile::fake()->create('sop.pdf', 100, 'application/pdf'),
        ])->assertRedirect();
        $this->assertDatabaseHas('admin_documents', ['title' => 'Mwezi SOP Handbook']);

        $csvResponse = $this->actingAs($admin)->get(route('portal.admin.reports.export', 'donations'));
        $csvResponse->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csvResponse->headers->get('Content-Type'));
    }
}
