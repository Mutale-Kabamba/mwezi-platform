<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\PartnerCommunication;
use App\Models\PartnerMou;
use App\Models\User;
use App\Models\UserDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminDeleteUserAndOrgTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_completely_delete_a_user_and_their_managed_organization(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $partnerUser = User::factory()->create(['role' => 'community_partner']);

        $docPath = 'user-docs/cv.pdf';
        Storage::disk('public')->put($docPath, 'pdf-content');
        UserDocument::create([
            'user_id' => $partnerUser->id,
            'title' => 'CV',
            'file_name' => 'cv.pdf',
            'file_path' => $docPath,
            'mime_type' => 'application/pdf',
            'file_size' => 11,
        ]);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $partnerUser->id,
            'organization_name' => 'Test Community Org',
            'hub_type' => 'ngo',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => '123 Cairo Rd',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260977111111',
            'verification_status' => 'verified',
        ]);

        $mouPath = 'partner-mous/agreement.pdf';
        Storage::disk('public')->put($mouPath, 'mou-content');
        PartnerMou::create([
            'hub_id' => $hub->id,
            'title' => '2026 MOU',
            'status' => 'active',
            'document_path' => $mouPath,
            'document_name' => 'agreement.pdf',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->delete(route('portal.admin.users.destroy', $partnerUser));

        $response->assertRedirect();
        $this->assertDatabaseMissing('users', ['id' => $partnerUser->id]);
        $this->assertDatabaseMissing('community_service_hubs', ['id' => $hub->id]);
        $this->assertDatabaseMissing('partner_mous', ['hub_id' => $hub->id]);
        $this->assertDatabaseMissing('user_documents', ['user_id' => $partnerUser->id]);
        Storage::disk('public')->assertMissing($docPath);
        Storage::disk('public')->assertMissing($mouPath);
    }

    public function test_admin_cannot_delete_own_account(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->delete(route('portal.admin.users.destroy', $admin));

        $response->assertForbidden();
        $this->assertDatabaseHas('users', ['id' => $admin->id]);
    }

    public function test_admin_can_completely_delete_an_organization_without_deleting_manager(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $manager = User::factory()->create(['role' => 'community_partner']);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $manager->id,
            'organization_name' => 'Zambia Health Hub',
            'hub_type' => 'clinic',
            'province' => 'Copperbelt',
            'district' => 'Kitwe',
            'address' => '45 Independence Ave',
            'latitude' => -12.8024,
            'longitude' => 28.2132,
            'contact_phone' => '+260977222222',
            'verification_status' => 'verified',
        ]);

        $member = User::factory()->create(['default_hub_id' => $hub->id]);

        $mouPath = 'partner-mous/hub-mou.pdf';
        Storage::disk('public')->put($mouPath, 'mou-bytes');
        PartnerMou::create([
            'hub_id' => $hub->id,
            'title' => 'Clinic MOU',
            'status' => 'active',
            'document_path' => $mouPath,
            'document_name' => 'hub-mou.pdf',
            'created_by' => $admin->id,
        ]);

        PartnerCommunication::create([
            'hub_id' => $hub->id,
            'channel' => 'whatsapp',
            'subject' => 'Monthly check-in',
            'logged_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->delete(route('portal.admin.hubs.destroy', $hub), [
            'delete_manager' => false,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseMissing('community_service_hubs', ['id' => $hub->id]);
        $this->assertDatabaseMissing('partner_mous', ['hub_id' => $hub->id]);
        $this->assertDatabaseMissing('partner_communications', ['hub_id' => $hub->id]);
        $this->assertDatabaseHas('users', ['id' => $manager->id]);
        $this->assertNull($member->fresh()->default_hub_id);
        Storage::disk('public')->assertMissing($mouPath);
    }

    public function test_admin_can_completely_delete_an_organization_and_its_non_admin_manager(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $manager = User::factory()->create(['role' => 'community_partner']);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $manager->id,
            'organization_name' => 'Discontinued NGO',
            'hub_type' => 'ngo',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Plot 9',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260977333333',
            'verification_status' => 'suspended',
        ]);

        $response = $this->actingAs($admin)->delete(route('portal.admin.hubs.destroy', $hub), [
            'delete_manager' => true,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseMissing('community_service_hubs', ['id' => $hub->id]);
        $this->assertDatabaseMissing('users', ['id' => $manager->id]);
    }

    public function test_non_admin_cannot_delete_users_or_organizations(): void
    {
        $member = User::factory()->create(['role' => 'primary_user']);
        $target = User::factory()->create(['role' => 'primary_user']);
        $hub = CommunityServiceHub::create([
            'organization_name' => 'Protected Hub',
            'hub_type' => 'school',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Plot 1',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260977111111',
            'verification_status' => 'verified',
        ]);

        $this->actingAs($member)->delete(route('portal.admin.users.destroy', $target))->assertForbidden();
        $this->actingAs($member)->delete(route('portal.admin.hubs.destroy', $hub))->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $target->id]);
        $this->assertDatabaseHas('community_service_hubs', ['id' => $hub->id]);
    }
}
