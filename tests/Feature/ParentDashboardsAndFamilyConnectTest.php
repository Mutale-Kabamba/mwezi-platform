<?php

namespace Tests\Feature;

use App\Models\CycleLog;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\ParentChildMessage;
use App\Models\TrustedConnection;
use App\Models\User;
use App\Models\UserLearningProgress;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ParentDashboardsAndFamilyConnectTest extends TestCase
{
    use RefreshDatabase;

    public function test_mother_dashboard_resolves_female_parent_tracks_learning_milestones_and_never_leaks_private_notes(): void
    {
        $mother = User::factory()->create([
            'name' => 'Mama Grace',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'has_personal_cycle' => true,
            'onboarding_completed_at' => now(),
        ]);

        $this->actingAs($mother)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Chanda',
                'child_age' => 13,
                'has_started_period' => true,
                'child_code' => '551122',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $daughter = User::where('name', 'Chanda')->firstOrFail();

        // Daughter logs period days with encrypted private notes & symptoms
        CycleLog::create([
            'user_id' => $daughter->id,
            'logged_date' => Carbon::today()->subDays(2)->toDateString(),
            'flow_intensity' => 'medium',
            'symptoms' => ['Severe Cramps'],
            'moods' => ['Anxious'],
            'pad_changes_count' => 4,
            'private_notes' => 'ULTRA_SECRET_DIARY_ENTRY_DO_NOT_SHARE',
        ]);

        EducationalCategory::ensureDefaults();
        $cat = EducationalCategory::where('slug', 'puberty-body-changes')->firstOrFail();
        $lesson = EducationalResource::create([
            'category_id' => $cat->id,
            'review_status' => 'approved',
            'format' => 'article',
            'audience_persona' => 'all',
            'title' => 'Puberty Confidence Lesson',
            'slug' => 'puberty-confidence-lesson',
            'summary' => 'Growing up with confidence',
            'body_content' => 'Full lesson body',
            'read_time_minutes' => 4,
        ]);

        UserLearningProgress::create([
            'user_id' => $daughter->id,
            'resource_id' => $lesson->id,
            'progress_percent' => 100,
            'quiz_score' => 90,
            'completed_at' => now(),
        ]);

        $response = $this->actingAs($mother)->get(route('dashboard'));
        $response->assertOk()
            ->assertDontSee('ULTRA_SECRET_DIARY_ENTRY_DO_NOT_SHARE')
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('parentDashboard.persona', 'female_parent')
                ->has('parentDashboard.tracks.mother_centre', 3)
                ->has('parentDashboard.tracks.hygiene_education', 2)
                ->has('parentDashboard.tracks.disposal_education', 2)
                ->where('companionCareSummaries.0.persona', 'female_parent')
                ->where('companionCareSummaries.0.learning.completed_count', 1)
                ->where('companionCareSummaries.0.learning.completed_modules.0.title', 'Puberty Confidence Lesson')
                ->whereNot('companionCareSummaries.0.shared_calendar', null)
            );
    }

    public function test_father_dashboard_enforces_non_surveillance_defaults_and_respects_daughter_privacy_revocation(): void
    {
        $father = User::factory()->create([
            'name' => 'Mr. Banda',
            'role' => 'trusted_contact',
            'gender' => 'male',
            'has_personal_cycle' => false,
            'onboarding_completed_at' => now(),
        ]);

        $this->actingAs($father)
            ->post(route('trusted-circle.dependents.store'), [
                'child_name' => 'Taonga Banda',
                'child_age' => 13,
                'has_started_period' => true,
                'child_code' => '778899',
                'luna_ai_level' => 'guided',
            ])
            ->assertRedirect();

        $daughter = User::where('name', 'Taonga Banda')->firstOrFail();
        $connection = TrustedConnection::where('primary_user_id', $daughter->id)
            ->where('trusted_user_id', $father->id)
            ->firstOrFail();

        // By default for male parent: share_calendar_dates is false (non-surveillance), father_centre guides are loaded
        $this->actingAs($father)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('parentDashboard.persona', 'male_parent')
                ->has('parentDashboard.tracks.father_centre', 3)
                ->where('companionCareSummaries.0.persona', 'male_parent')
                ->where('companionCareSummaries.0.cycle_shared', true)
                ->where('companionCareSummaries.0.shared_calendar', null)
            );

        // Daughter toggles off cycle_phase sharing completely on her Trusted Circle page
        $this->actingAs($daughter)
            ->patch(route('trusted-circle.permissions', $connection->id), [
                'permissions' => [
                    'share_learning_progress' => true,
                    'cycle_phase' => false,
                    'share_calendar_dates' => false,
                    'share_cycle_history' => false,
                ],
            ])
            ->assertRedirect();

        $this->actingAs($father)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('companionCareSummaries.0.cycle_shared', false)
                ->where('companionCareSummaries.0.predicted_start_date', 'Private')
            );
    }

    public function test_parent_child_family_connect_supports_encrypted_requests_unread_badges_and_shared_guides(): void
    {
        $mother = User::factory()->create([
            'name' => 'Mama Mulenga',
            'role' => 'trusted_contact',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);

        $daughter = User::factory()->create([
            'name' => 'Wendy Mulenga',
            'role' => 'primary_user',
            'gender' => 'female',
            'onboarding_completed_at' => now(),
        ]);

        $outsider = User::factory()->create([
            'role' => 'trusted_contact',
            'onboarding_completed_at' => now(),
        ]);

        $connection = TrustedConnection::create([
            'primary_user_id' => $daughter->id,
            'trusted_user_id' => $mother->id,
            'invite_code' => 'MWZ-FAM123',
            'contact_name' => 'Mama Mulenga',
            'contact_channel' => $mother->email,
            'relationship' => 'mother',
            'status' => 'active',
            'permissions' => ['cycle_phase' => true, 'share_learning_progress' => true],
        ]);

        // 1. Daughter sends a 1-tap support request for sanitary pads
        $this->actingAs($daughter)
            ->post(route('family-connect.send'), [
                'trusted_connection_id' => $connection->id,
                'message_type' => 'support_request',
                'request_category' => 'pads_supplies',
                'body' => 'Could we restock sanitary pads before Monday?',
            ])
            ->assertRedirect();

        $msg = ParentChildMessage::firstOrFail();
        $this->assertSame('pending', $msg->request_status);

        // Verify field-level encryption at rest in database
        $rawCiphertext = DB::table('parent_child_messages')->where('id', $msg->id)->value('body');
        $this->assertNotSame('Could we restock sanitary pads before Monday?', $rawCiphertext);
        $this->assertSame('Could we restock sanitary pads before Monday?', $msg->body);

        // 2. Mother sees unread count badge = 1 on dashboard before opening Family Connect
        $this->actingAs($mother)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.familyConnectUnreadCount', 1)
                ->has('companionCareSummaries.0.pending_support_requests', 1)
            );

        // 3. Outsider blocked from hijacking connection or request status
        $this->actingAs($outsider)
            ->post(route('family-connect.send'), [
                'trusted_connection_id' => $connection->id,
                'message_type' => 'text',
                'body' => 'Intruder message',
            ])
            ->assertStatus(403);

        $this->actingAs($outsider)
            ->patch(route('family-connect.status', $msg->id), [
                'request_status' => 'fulfilled',
            ])
            ->assertStatus(403);

        // 4. Mother opens /family-connect (marks message read), marks request fulfilled, and shares a disposal guide
        $this->actingAs($mother)
            ->get(route('family-connect.index', ['connection' => $connection->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('FamilyConnect/Index')
                ->has('messages', 1)
            );

        $this->assertNotNull($msg->fresh()->read_at);

        $this->actingAs($mother)
            ->patch(route('family-connect.status', $msg->id), [
                'request_status' => 'fulfilled',
                'reply_note' => 'Bought two packs for you today!',
            ])
            ->assertRedirect();

        $this->assertSame('fulfilled', $msg->fresh()->request_status);

        $disposalGuide = EducationalResource::where('audience_persona', 'disposal_guide')->firstOrFail();
        $this->actingAs($mother)
            ->post(route('family-connect.send'), [
                'trusted_connection_id' => $connection->id,
                'message_type' => 'shared_resource',
                'shared_resource_id' => $disposalGuide->id,
            ])
            ->assertRedirect();

        // Daughter sees unread count = 2 (mother's reply note + shared disposal guide)
        $this->actingAs($daughter)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.familyConnectUnreadCount', 2)
                ->where('familyConnectSummary.unread_count', 2)
            );
    }
}
