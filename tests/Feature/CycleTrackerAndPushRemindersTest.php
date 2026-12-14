<?php

namespace Tests\Feature;

use App\Models\CycleLog;
use App\Models\CyclePrediction;
use App\Models\CycleProfile;
use App\Models\EducationalCategory;
use App\Models\EducationalResource;
use App\Models\PushSubscription;
use App\Models\User;
use App\Models\UserLearningProgress;
use App\Services\CycleTrackerService;
use App\Services\WebPushService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CycleTrackerAndPushRemindersTest extends TestCase
{
    use RefreshDatabase;

    public function test_cycle_tracker_advances_daily_and_rolls_over_stale_predictions(): void
    {
        $user = User::factory()->create(['role' => 'primary_user', 'has_personal_cycle' => true]);
        $profile = CycleProfile::create([
            'user_id' => $user->id,
            'average_cycle_length' => 28,
            'average_period_length' => 5,
            'last_period_start' => '2026-10-01',
            'has_started_period' => true,
        ]);

        // Deliberately insert a stale prediction in the past
        CyclePrediction::create([
            'user_id' => $user->id,
            'predicted_start_date' => '2026-10-29',
            'predicted_end_date' => '2026-11-03',
            'confidence_score' => 0.9,
        ]);

        $tracker = app(CycleTrackerService::class);

        $day10 = $tracker->computeStatus($profile, null, Carbon::parse('2026-10-10'));
        $day11 = $tracker->computeStatus($profile, null, Carbon::parse('2026-10-11'));

        $this->assertSame(10, $day10['current_cycle_day']);
        $this->assertSame(19, $day10['days_until_next']);
        $this->assertSame(11, $day11['current_cycle_day']);
        $this->assertSame(18, $day11['days_until_next']);

        // 35 days after Oct 1 (Nov 5) -> 1 full 28-day cycle elapsed + 7 days = Day 8, 21 days left
        $rolled = $tracker->computeStatus($profile, null, Carbon::parse('2026-11-05'));
        $this->assertSame(8, $rolled['current_cycle_day']);
        $this->assertSame(21, $rolled['days_until_next']);
        $this->assertSame('2026-11-26', $rolled['next_period_ymd']);
    }

    public function test_logging_period_on_day_14_updates_last_period_start_and_prediction(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-15 09:00:00'));

        try {
            $user = User::factory()->create(['role' => 'primary_user', 'has_personal_cycle' => true]);
            $profile = CycleProfile::create([
                'user_id' => $user->id,
                'average_cycle_length' => 28,
                'average_period_length' => 5,
                'last_period_start' => Carbon::today()->subDays(14)->toDateString(),
                'has_started_period' => true,
            ]);

            $response = $this->actingAs($user)->postJson(route('cycle.log.store'), [
                'logged_date' => Carbon::today()->toDateString(),
                'flow_intensity' => 'medium',
                'symptoms' => ['Cramps'],
                'moods' => ['Calm'],
            ]);

            $response->assertOk();
            $this->assertSame('2026-12-15', Carbon::parse($profile->fresh()->last_period_start)->toDateString());

            $prediction = CyclePrediction::where('user_id', $user->id)->first();
            $this->assertNotNull($prediction);
            $this->assertSame('2027-01-12', Carbon::parse($prediction->predicted_start_date)->toDateString());
        } finally {
            Carbon::setTestNow();
        }
    }

    public function test_morning_afternoon_evening_cycle_reminders_target_subscribed_users_on_cycles(): void
    {
        Cache::flush();

        $onCycleUser = User::factory()->create(['role' => 'primary_user', 'has_personal_cycle' => true]);
        CycleProfile::create([
            'user_id' => $onCycleUser->id,
            'average_cycle_length' => 28,
            'average_period_length' => 5,
            'last_period_start' => Carbon::today()->subDays(10)->toDateString(),
            'has_started_period' => true,
        ]);
        PushSubscription::create([
            'user_id' => $onCycleUser->id,
            'endpoint' => 'https://push.example.test/on-cycle',
            'endpoint_hash' => hash('sha256', 'https://push.example.test/on-cycle'),
        ]);

        // Off-cycle user (male / not tracking) with subscription should NOT receive cycle reminders
        $offCycleUser = User::factory()->create([
            'role' => 'trusted_contact',
            'gender' => 'male',
            'has_personal_cycle' => false,
        ]);
        PushSubscription::create([
            'user_id' => $offCycleUser->id,
            'endpoint' => 'https://push.example.test/off-cycle',
            'endpoint_hash' => hash('sha256', 'https://push.example.test/off-cycle'),
        ]);

        $this->artisan('mwezi:send-cycle-reminders morning')->assertSuccessful();
        $this->artisan('mwezi:send-cycle-reminders afternoon')->assertSuccessful();
        $this->artisan('mwezi:send-cycle-reminders evening')->assertSuccessful();

        // Duplicate morning run should be deduplicated
        $this->artisan('mwezi:send-cycle-reminders morning')->assertSuccessful();

        $queued = WebPushService::pullQueuedNotifications($onCycleUser->id);
        $this->assertCount(3, $queued);
        $this->assertSame('cycle_reminder', $queued[0]['type']);
        $this->assertSame('/cycle/check-in', $queued[0]['url']);

        $offCycleQueued = WebPushService::pullQueuedNotifications($offCycleUser->id);
        $this->assertCount(0, $offCycleQueued);
    }

    public function test_recommended_notifications_use_user_interactions_and_cap_daily(): void
    {
        Cache::flush();

        $user = User::factory()->create(['role' => 'primary_user', 'has_personal_cycle' => true]);
        CycleProfile::create([
            'user_id' => $user->id,
            'average_cycle_length' => 28,
            'average_period_length' => 5,
            'last_period_start' => Carbon::today()->subDays(26)->toDateString(),
            'has_started_period' => true,
        ]);
        PushSubscription::create([
            'user_id' => $user->id,
            'endpoint' => 'https://push.example.test/rec-user',
            'endpoint_hash' => hash('sha256', 'https://push.example.test/rec-user'),
        ]);

        $category = EducationalCategory::create([
            'name' => 'Cycle Care',
            'slug' => 'cycle-care',
            'description' => 'Cycle care guides',
        ]);
        $resource = EducationalResource::create([
            'category_id' => $category->id,
            'title' => 'Managing Period Cramps Safely',
            'slug' => 'managing-period-cramps-safely',
            'summary' => 'Practical cramp relief tips.',
            'body_content' => 'Stay hydrated and use gentle heat.',
            'format' => 'article',
            'review_status' => 'approved',
        ]);

        UserLearningProgress::create([
            'user_id' => $user->id,
            'resource_id' => $resource->id,
            'progress_percent' => 45,
        ]);

        CycleLog::create([
            'user_id' => $user->id,
            'logged_date' => Carbon::today()->subDay()->toDateString(),
            'flow_intensity' => 'none',
            'symptoms' => ['Cramps'],
            'moods' => ['Tired'],
        ]);

        $this->artisan('mwezi:send-recommended-notifications')->assertSuccessful();
        // Second run same day should skip (1/day cap)
        $this->artisan('mwezi:send-recommended-notifications')->assertSuccessful();

        $queued = WebPushService::pullQueuedNotifications($user->id);
        $this->assertCount(1, $queued);
        $this->assertSame('recommended_tip', $queued[0]['type']);
    }

    public function test_user_can_log_missed_cycle_with_smart_triage_and_save_flow_color(): void
    {
        $user = User::factory()->create(['role' => 'primary_user', 'has_personal_cycle' => true]);

        // Save flow color with daily log
        $this->actingAs($user)->postJson(route('cycle.log.store'), [
            'logged_date' => Carbon::today()->toDateString(),
            'flow_intensity' => 'heavy',
            'flow_color' => 'bright_red',
        ])->assertOk();

        $this->assertDatabaseHas('cycle_logs', [
            'user_id' => $user->id,
            'flow_intensity' => 'heavy',
            'flow_color' => 'bright_red',
        ]);

        // Log a 7-day late cycle with causes
        $this->actingAs($user)->post(route('cycle.missed.store'), [
            'expected_date' => Carbon::today()->subDays(7)->toDateString(),
            'days_late' => 7,
            'possible_causes' => ['stress', 'sleep_travel'],
            'notes' => 'Busy exam week',
        ])->assertRedirect();

        $this->assertDatabaseHas('missed_cycle_logs', [
            'user_id' => $user->id,
            'days_late' => 7,
            'delay_band' => '5_10',
            'recommended_action' => 'test_or_luna',
        ]);

        // Verify delay band triage thresholds
        $tracker = app(CycleTrackerService::class);
        $this->assertSame('1_3', $tracker->assessMissedCycle(2)['delay_band']);
        $this->assertSame('3_5', $tracker->assessMissedCycle(4)['delay_band']);
        $this->assertSame('5_10', $tracker->assessMissedCycle(8)['delay_band']);
        $this->assertSame('10_30', $tracker->assessMissedCycle(15)['delay_band']);
        $this->assertSame('30_plus', $tracker->assessMissedCycle(35)['delay_band']);
    }
}
