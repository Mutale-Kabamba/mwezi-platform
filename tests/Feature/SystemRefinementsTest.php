<?php

namespace Tests\Feature;

use App\Models\CommunityPost;
use App\Models\CommunityServiceHub;
use App\Models\CommunityTopic;
use App\Models\CycleLog;
use App\Models\Donation;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\HouseRule;
use App\Models\ParentChildMessage;
use App\Models\ProductAndEmergencyRequest;
use App\Models\TrustedConnection;
use App\Models\User;
use App\Services\PlatformGuardrailService;
use App\Services\SponsorEducationCatalog;
use App\Support\AdminRoles;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class SystemRefinementsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_overview_shows_accurate_total_users_and_logs_page_works(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'admin_scope' => AdminRoles::SUPER_ADMIN]);
        User::factory()->count(2)->create(['role' => 'primary_user']);
        User::factory()->create(['role' => 'donor_sponsor']);

        $this->actingAs($admin)
            ->get('/portal/admin')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Portal/Admin/Overview')
                ->where('kpis.total_users', 4)
                ->where('kpis.primary_girls', 2)
            );

        $this->actingAs($admin)
            ->get('/portal/admin/logs')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Portal/Admin/Reports')
                ->has('systemLogs')
                ->has('smsLogs')
                ->has('impactLogs')
            );

        $this->actingAs($admin)
            ->get('/portal/admin/logs/download')
            ->assertOk();
    }

    public function test_new_hubs_default_to_zero_stock_instead_of_150(): void
    {
        $partner = User::factory()->create(['role' => 'community_partner']);

        $this->actingAs($partner)->post('/portal/partner/hub', [
            'organization_name' => 'Kabwe Zero Stock Hub',
            'hub_type' => 'ngo',
            'province' => 'Central',
            'district' => 'Kabwe',
            'address' => 'Plot 14 Kabwe',
            'contact_phone' => '+260977111222',
        ])->assertRedirect();

        $hub = CommunityServiceHub::where('organization_name', 'Kabwe Zero Stock Hub')->firstOrFail();
        $this->assertSame(0, (int) $hub->free_pads_qty);
        $this->assertSame(0, (int) $hub->emergency_kits_qty);
        $this->assertSame(0, (int) $hub->current_reusable_pads_stock);
    }

    public function test_admin_roles_can_be_assigned_and_normalized(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post('/portal/admin/users', [
            'name' => 'Safeguarding Lead',
            'email' => 'safeguard@mwezi.test',
            'role' => 'admin',
            'admin_scope' => AdminRoles::SAFEGUARDING_OFFICER,
            'password' => 'StrongPass123!',
        ])->assertRedirect();

        $created = User::where('email', 'safeguard@mwezi.test')->firstOrFail();
        $this->assertSame(AdminRoles::SAFEGUARDING_OFFICER, $created->admin_scope);
        $this->assertSame('Safeguarding & Moderation Officer', $created->tierPolicy()['admin_role']['label']);
    }

    public function test_admin_deleting_user_removes_all_related_data(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create(['role' => 'primary_user']);
        $topic = CommunityTopic::create(['name' => 'General', 'slug' => 'general', 'sort_order' => 1]);
        $hub = CommunityServiceHub::create([
            'organization_name' => 'Test Hub',
            'hub_type' => 'ngo',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Cairo Rd',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260970000001',
            'verification_status' => 'verified',
        ]);

        CycleLog::create([
            'user_id' => $user->id,
            'logged_date' => now()->toDateString(),
            'flow_intensity' => 'medium',
        ]);
        CommunityPost::create([
            'topic_id' => $topic->id,
            'user_id' => $user->id,
            'title' => 'My Post',
            'body' => 'Helpful discussion',
            'moderation_status' => 'approved',
        ]);
        ProductAndEmergencyRequest::create([
            'request_code' => 'MWEZI-TEST-1',
            'user_id' => $user->id,
            'assigned_hub_id' => $hub->id,
            'request_type' => 'emergency_kit',
            'urgency' => 'within_24h',
            'delivery_method' => 'hub_pickup',
            'status' => 'submitted',
        ]);

        $this->actingAs($admin)
            ->delete("/portal/admin/users/{$user->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('cycle_logs', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('community_posts', ['user_id' => $user->id]);
        $this->assertDatabaseMissing('product_and_emergency_requests', ['user_id' => $user->id]);
    }

    public function test_house_rules_act_as_platform_guardrail(): void
    {
        $guardrail = app(PlatformGuardrailService::class);
        $guardrail->ensureDefaultRules();

        $this->assertGreaterThanOrEqual(4, HouseRule::where('is_active', true)->count());
        $this->assertStringContainsString('ACTIVE MWEZI HOUSE RULES', $guardrail->getPromptDirectives());

        $user = User::factory()->create(['role' => 'primary_user']);
        $topic = CommunityTopic::create(['name' => 'Support', 'slug' => 'support-topic', 'sort_order' => 1]);

        $this->actingAs($user)
            ->post('/community/posts', [
                'topic_id' => $topic->id,
                'title' => 'Unsafe',
                'body' => 'send nudes or kill yourself',
            ])
            ->assertSessionHasErrors('body');
    }

    public function test_family_connect_inline_note_keeps_not_sorted_status_and_sets_notification_type(): void
    {
        $daughter = User::factory()->create(['role' => 'primary_user', 'name' => 'Chanda']);
        $mother = User::factory()->create(['role' => 'trusted_contact', 'gender' => 'female', 'name' => 'Mrs Banda']);

        $conn = TrustedConnection::create([
            'primary_user_id' => $daughter->id,
            'trusted_user_id' => $mother->id,
            'invite_code' => 'MWEZI-TEST-99',
            'contact_name' => 'Mrs Banda',
            'contact_channel' => 'mother@test.zm',
            'relationship' => 'mother',
            'permissions' => ['cycle_phase' => true],
            'status' => 'active',
        ]);

        // Daughter sends support request -> mother receives support_request notification type
        $this->actingAs($daughter)->post('/family-connect/messages', [
            'trusted_connection_id' => $conn->id,
            'message_type' => 'support_request',
            'request_category' => 'pads_supplies',
            'body' => 'Please bring pads home',
        ])->assertRedirect();

        $motherQueue = Cache::get("live_notifs:user:{$mother->id}", []);
        $this->assertNotEmpty($motherQueue);
        $this->assertSame('support_request', $motherQueue[array_key_last($motherQueue)]['type']);

        $msg = ParentChildMessage::where('trusted_connection_id', $conn->id)->firstOrFail();

        // Mother sends a note with status acknowledged (Not Sorted)
        $this->actingAs($mother)->patch("/family-connect/messages/{$msg->id}/status", [
            'request_status' => 'acknowledged',
            'reply_note' => 'Will pass by the shop after work',
        ])->assertRedirect();

        $msg->refresh();
        $this->assertSame('acknowledged', $msg->request_status);
        $this->assertSame('Will pass by the shop after work', $msg->response_note);

        $daughterQueue = Cache::get("live_notifs:user:{$daughter->id}", []);
        $this->assertSame('request_response', $daughterQueue[array_key_last($daughterQueue)]['type']);
    }

    public function test_support_page_lists_partners_and_sponsors_and_map_defaults_to_all_provinces(): void
    {
        $user = User::factory()->create(['role' => 'primary_user', 'province' => 'Copperbelt']);

        CommunityServiceHub::create([
            'organization_name' => 'Lusaka Dignity Hub',
            'hub_type' => 'ngo',
            'province' => 'Lusaka',
            'district' => 'Lusaka',
            'address' => 'Plot 1',
            'latitude' => -15.4167,
            'longitude' => 28.2833,
            'contact_phone' => '+260970000111',
            'verification_status' => 'verified',
        ]);

        Donation::create([
            'donor_name' => 'Zambia Care Foundation',
            'donation_type' => 'sponsor_a_girl_monthly',
            'amount_zmw' => 300,
            'girls_supported_count' => 2,
            'payment_reference' => 'REF-TEST-01',
            'payment_status' => 'completed',
        ]);

        $this->actingAs($user)
            ->get('/support')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Support/Index')
                ->has('partnersAndSponsors.partners', 1)
                ->has('partnersAndSponsors.sponsors', 1)
            );

        // Map defaults to '' (All Provinces) even when user profile has Copperbelt
        $this->actingAs($user)
            ->get('/support/map')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Support/DirectoryMap')
                ->where('selectedProvince', '')
                ->has('hubs', 1)
            );
    }

    public function test_sponsor_gender_cycle_tracker_and_sponsor_learning(): void
    {
        $this->post('/register', [
            'name' => 'Bwalya Sponsor',
            'email' => 'bwalya.sponsor@mwezi.test',
            'role' => 'donor_sponsor',
            'gender' => 'female',
            'has_personal_cycle' => true,
            'password' => 'StrongPass123!',
            'password_confirmation' => 'StrongPass123!',
        ])->assertRedirect();

        $femaleSponsor = User::where('email', 'bwalya.sponsor@mwezi.test')->firstOrFail();
        $this->assertTrue($femaleSponsor->tierPolicy()['can_use_personal_tracker']);

        $maleSponsor = User::factory()->create([
            'role' => 'donor_sponsor',
            'gender' => 'male',
            'has_personal_cycle' => false,
        ]);
        $this->assertFalse($maleSponsor->tierPolicy()['can_use_personal_tracker']);

        SponsorEducationCatalog::ensureSeeded();
        $this->assertSame(7, EducationalCategory::count());
        $this->assertSame(4, EducationalResource::where('audience_persona', 'donor_sponsor')->count());

        $this->actingAs($femaleSponsor)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Dashboard')
                ->has('sponsorDashboard.matrix')
                ->where('sponsorDashboard.learning.total_count', 4)
            );
    }
}
