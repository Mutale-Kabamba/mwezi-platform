<?php

namespace Tests\Feature;

use App\Models\CommunityServiceHub;
use App\Models\EducationalCategory;
use App\Models\User;
use App\Models\UserDocument;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class SpecialistCredentialsAndPermissionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_specialist_cv_verification_private_docs_and_granular_admin_permissions(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create(['role' => 'admin']);
        $otherUser = User::factory()->create(['role' => 'primary_user']);
        $specialist = User::factory()->create([
            'role' => 'health_reviewer',
            'primary_track' => 'educator',
            'professional_tracks' => ['educator', 'peer_coach'],
            'credential_verification_status' => 'unsubmitted',
            'hpcz_verification_status' => 'pending',
        ]);

        // 1. Before approval, Overview loads (Verification Gate), but management tools are locked (403)
        $this->actingAs($specialist)->get(route('portal.reviewer'))->assertOk();
        $this->actingAs($specialist)->get(route('portal.reviewer.queue'))->assertForbidden();
        $this->actingAs($specialist)->get(route('portal.reviewer.care'))->assertForbidden();
        $this->actingAs($specialist)->get(route('portal.reviewer.estudio'))->assertForbidden();

        // 2. Submitting without a CV is rejected
        $this->actingAs($specialist)
            ->post(route('portal.reviewer.credentials.submit'), [
                'primary_track' => 'educator',
                'professional_tracks' => ['educator', 'peer_coach'],
                'clinical_specialty' => 'MHM Educator',
            ])
            ->assertSessionHasErrors('cv');

        // 3. Upload CV + Certificate on private local disk and submit
        $this->actingAs($specialist)
            ->post(route('portal.reviewer.credentials.documents.store'), [
                'document_type' => 'cv',
                'title' => 'My Educator CV',
                'file' => UploadedFile::fake()->create('educator-cv.pdf', 120, 'application/pdf'),
            ])
            ->assertRedirect();

        $cvDoc = UserDocument::where('user_id', $specialist->id)->where('document_type', 'cv')->firstOrFail();
        $this->assertSame('local', $cvDoc->storage_disk);
        Storage::disk('local')->assertExists($cvDoc->file_path);

        $this->actingAs($specialist)
            ->post(route('portal.reviewer.credentials.submit'), [
                'primary_track' => 'educator',
                'professional_tracks' => ['educator', 'peer_coach'],
                'clinical_specialty' => 'MHM Educator',
                'bio' => '5 years facilitating school menstrual health clubs in Lusaka.',
            ])
            ->assertRedirect();

        $specialist->refresh();
        $this->assertSame('submitted', $specialist->credential_verification_status);

        // 4. Private CV download: other user -> 403, owner -> 200, admin -> 200
        $this->actingAs($otherUser)->get(route('portal.credentials.download', $cvDoc->id))->assertForbidden();
        $this->actingAs($specialist)->get(route('portal.credentials.download', $cvDoc->id))->assertOk();
        $this->actingAs($admin)->get(route('portal.credentials.download', $cvDoc->id))->assertOk();

        // 5. Admin approves with ONLY create_courses + moderate_community
        $this->actingAs($admin)
            ->post(route('portal.admin.specialists.review', $specialist->id), [
                'decision' => 'approved',
                'portal_permissions' => ['create_courses', 'moderate_community'],
                'review_notes' => 'Strong teaching CV. Approved for course creation.',
            ])
            ->assertRedirect();

        $specialist->refresh();
        $this->assertSame('approved', $specialist->credential_verification_status);
        $this->assertTrue($specialist->hasPortalPermission('create_courses'));
        $this->assertFalse($specialist->hasPortalPermission('review_approve_content'));
        $this->assertFalse($specialist->hasPortalPermission('manage_clinical_care'));

        // Can access E-Studio, still blocked from Review Queue & Clinical Care
        $this->actingAs($specialist)->get(route('portal.reviewer.estudio'))->assertOk();
        $this->actingAs($specialist)->get(route('portal.reviewer.queue'))->assertForbidden();
        $this->actingAs($specialist)->get(route('portal.reviewer.care'))->assertForbidden();

        // Course created by create_courses-only specialist goes to pending_medical_review
        EducationalCategory::ensureDefaults();
        $cat = EducationalCategory::firstOrFail();

        $this->actingAs($specialist)
            ->post(route('portal.reviewer.estudio.create'), [
                'item_type' => 'course',
                'category_id' => $cat->id,
                'title' => 'School Girls Club Starter Guide',
                'format' => 'article',
                'summary' => 'Facilitator checklist for schools.',
                'body_content' => 'Step-by-step guidance for running safe school clubs.',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('educational_resources', [
            'title' => 'School Girls Club Starter Guide',
            'review_status' => 'pending_medical_review',
        ]);

        // 6. Admin upgrades permissions to include review_approve_content
        $this->actingAs($admin)
            ->post(route('portal.admin.specialists.review', $specialist->id), [
                'decision' => 'approved',
                'portal_permissions' => ['create_courses', 'review_approve_content'],
            ])
            ->assertRedirect();

        $specialist->refresh();
        $this->actingAs($specialist)->get(route('portal.reviewer.queue'))->assertOk();
    }

    public function test_admin_can_grant_and_revoke_estudio_access_for_support_organization(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $partner = User::factory()->create(['role' => 'community_partner']);

        $hub = CommunityServiceHub::create([
            'manager_user_id' => $partner->id,
            'organization_name' => 'Lusaka Girls Education NGO',
            'hub_type' => 'ngo',
            'primary_role' => 'educator',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Cairo Rd',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260977555111',
            'verification_status' => 'verified',
        ]);

        $this->assertFalse($partner->hasPortalPermission('create_courses'));

        // Admin grants E-Studio access
        $this->actingAs($admin)
            ->post(route('portal.admin.hubs.permissions', $hub->id), ['allow_estudio' => true])
            ->assertRedirect();

        $partner->refresh();
        $this->assertTrue($partner->hasPortalPermission('create_courses'));
        $this->assertTrue($partner->isApprovedEducator());

        // Admin revokes E-Studio access
        $this->actingAs($admin)
            ->post(route('portal.admin.hubs.permissions', $hub->id), ['allow_estudio' => false])
            ->assertRedirect();

        $partner->refresh();
        $this->assertFalse($partner->hasPortalPermission('create_courses'));
    }
}
