<?php

namespace App\Services;

use App\Models\CommunityComment;
use App\Models\CommunityPost;
use App\Models\CycleLog;
use App\Models\CycleProfile;
use App\Models\EducationalResource;
use App\Models\LunaConversation;
use App\Models\ProductAndEmergencyRequest;
use App\Models\PushSubscription;
use App\Models\User;
use App\Models\UserLearningProgress;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class SmartNotificationService
{
    public const SLOTS = ['morning', 'afternoon', 'evening'];

    public function __construct(protected CycleTrackerService $cycleTracker) {}

    /**
     * Send automatic Morning, Afternoon, or Evening cycle log reminders via Web Push
     * to all users who are on cycles and have an active push subscription (installed app).
     *
     * @return array{slot: string, eligible: int, sent: int, skipped: int}
     */
    public function sendCycleLogReminders(string $slot, ?Carbon $now = null): array
    {
        $slot = in_array($slot, self::SLOTS, true) ? $slot : 'morning';
        $today = ($now ? $now->copy() : Carbon::today())->startOfDay();
        $todayYmd = $today->toDateString();

        $subscribedUserIds = PushSubscription::query()
            ->distinct()
            ->pluck('user_id');

        if ($subscribedUserIds->isEmpty()) {
            return ['slot' => $slot, 'eligible' => 0, 'sent' => 0, 'skipped' => 0];
        }

        $users = User::with(['cycleProfile', 'privacySettings'])
            ->whereIn('id', $subscribedUserIds)
            ->get();

        $eligible = 0;
        $sent = 0;
        $skipped = 0;

        foreach ($users as $user) {
            if (! $this->isUserOnCycles($user)) {
                continue;
            }

            if ($this->hasOptedOut($user, 'cycle_reminders')) {
                $skipped++;

                continue;
            }

            $eligible++;

            $dedupeKey = "cycle_reminder:{$user->id}:{$slot}:{$todayYmd}";
            if (! Cache::add($dedupeKey, true, now()->addHours(20))) {
                $skipped++;

                continue;
            }

            $todayLog = CycleLog::where('user_id', $user->id)
                ->whereDate('logged_date', $todayYmd)
                ->first();

            $profile = $user->cycleProfile;
            $status = $profile ? $this->cycleTracker->computeStatus($profile, null, $today) : null;
            $isBleedingOrMenstrual = ($status['is_menstrual_phase'] ?? false)
                || ($todayLog && in_array($todayLog->flow_intensity, ['spotting', 'light', 'medium', 'heavy'], true));

            // If user already logged today and is not actively bleeding/in menstrual phase, avoid duplicate afternoon/evening pings.
            if ($todayLog && ! $isBleedingOrMenstrual) {
                $skipped++;

                continue;
            }

            [$title, $body] = $this->buildCycleReminderCopy($slot, $todayLog !== null, $status);

            WebPushService::notifyUser(
                $user,
                $title,
                $body,
                '/cycle/check-in',
                "mwezi-cycle-{$slot}-{$todayYmd}",
                'cycle_reminder'
            );

            $sent++;
        }

        return [
            'slot' => $slot,
            'eligible' => $eligible,
            'sent' => $sent,
            'skipped' => $skipped,
        ];
    }

    /**
     * Send a randomized, interaction-based recommended push notification to installed app users.
     *
     * @return array{eligible: int, sent: int, skipped: int}
     */
    public function sendRecommendedNotifications(?Carbon $now = null): array
    {
        $today = ($now ? $now->copy() : Carbon::today())->startOfDay();
        $todayYmd = $today->toDateString();

        $subscribedUserIds = PushSubscription::query()
            ->distinct()
            ->pluck('user_id');

        if ($subscribedUserIds->isEmpty()) {
            return ['eligible' => 0, 'sent' => 0, 'skipped' => 0];
        }

        $users = User::with(['cycleProfile', 'privacySettings'])
            ->whereIn('id', $subscribedUserIds)
            ->get();

        $eligible = 0;
        $sent = 0;
        $skipped = 0;

        foreach ($users as $user) {
            if ($this->hasOptedOut($user, 'recommended_tips')) {
                $skipped++;

                continue;
            }

            $eligible++;

            // Cap at 1 recommended notification per user per day.
            $dailyKey = "recommended_notif:{$user->id}:{$todayYmd}";
            if (Cache::has($dailyKey)) {
                $skipped++;

                continue;
            }

            $recommendation = $this->pickRandomRecommendationForUser($user, $today);
            if (! $recommendation) {
                $skipped++;

                continue;
            }

            Cache::put($dailyKey, $recommendation['key'], now()->addHours(22));
            Cache::put("recommended_recent:{$user->id}:{$recommendation['key']}", true, now()->addHours(48));

            WebPushService::notifyUser(
                $user,
                $recommendation['title'],
                $recommendation['body'],
                $recommendation['url'],
                'mwezi-rec-'.$recommendation['key'],
                'recommended_tip'
            );

            $sent++;
        }

        return [
            'eligible' => $eligible,
            'sent' => $sent,
            'skipped' => $skipped,
        ];
    }

    /**
     * Build a personalized pool of recommendations derived from the user's app interactions
     * and return one randomly (excluding items sent in the last 48 hours).
     *
     * @return array{key: string, title: string, body: string, url: string}|null
     */
    public function pickRandomRecommendationForUser(User $user, ?Carbon $today = null): ?array
    {
        $today = ($today ? $today->copy() : Carbon::today())->startOfDay();
        $policy = $user->tierPolicy();
        $candidates = [];

        // 1. In-progress Learn Hub lesson
        $inProgress = UserLearningProgress::with('resource')
            ->where('user_id', $user->id)
            ->whereNull('completed_at')
            ->where('progress_percent', '>', 0)
            ->latest('updated_at')
            ->first();

        if ($inProgress && $inProgress->resource) {
            $candidates[] = [
                'key' => 'resume_lesson_'.$inProgress->resource->id,
                'title' => 'Continue Your Lesson',
                'body' => "Pick up where you left off: \"{$inProgress->resource->title}\".",
                'url' => "/learn/article/{$inProgress->resource->slug}",
            ];
        }

        // 2. Recent cycle log symptom-based recommendation
        $recentLog = CycleLog::where('user_id', $user->id)
            ->whereDate('logged_date', '>=', $today->copy()->subDays(7)->toDateString())
            ->latest('logged_date')
            ->first();

        if ($recentLog && is_array($recentLog->symptoms) && count($recentLog->symptoms) > 0) {
            $symptom = (string) $recentLog->symptoms[0];
            $candidates[] = [
                'key' => 'symptom_luna_'.strtolower(preg_replace('/[^a-z0-9]+/i', '_', $symptom)),
                'title' => 'Gentle Comfort Tip',
                'body' => "You recently logged {$symptom}. Ask Luna AI for safe, practical relief ideas.",
                'url' => '/luna',
            ];
        }

        // 3. Upcoming period readiness (within 3 days)
        if ($this->isUserOnCycles($user) && $user->cycleProfile) {
            $status = $this->cycleTracker->computeStatus($user->cycleProfile, null, $today);
            if ($status['days_until_next'] <= 3) {
                $candidates[] = [
                    'key' => 'upcoming_period_kit',
                    'title' => 'Cycle Readiness Check',
                    'body' => "Your next cycle is expected in ~{$status['days_until_next']} day(s). Need free pads or a nearby hub?",
                    'url' => '/support/map',
                ];
            }
        }

        // 4. Luna AI interaction follow-up
        if (LunaConversation::where('user_id', $user->id)->exists()) {
            $candidates[] = [
                'key' => 'luna_followup',
                'title' => 'Luna AI Is Here Anytime',
                'body' => 'Have a new health or cycle question today? Chat privately with Luna AI.',
                'url' => '/luna',
            ];
        }

        // 5. Community interaction prompt (if allowed for user's tier)
        if ($policy['can_access_community'] ?? false) {
            $hasCommunityActivity = CommunityPost::where('user_id', $user->id)->exists()
                || CommunityComment::where('user_id', $user->id)->exists();

            if ($hasCommunityActivity) {
                $candidates[] = [
                    'key' => 'community_check',
                    'title' => 'New Voices in Community',
                    'body' => 'See the latest anonymous tips and questions from sisters across Zambia.',
                    'url' => '/community',
                ];
            }
        }

        // 6. Supply request follow-up
        if (ProductAndEmergencyRequest::where('user_id', $user->id)->exists()) {
            $candidates[] = [
                'key' => 'support_hub_check',
                'title' => 'Free Pad Hubs Near You',
                'body' => 'Check live pad stock and pickup hours at verified hubs in your district.',
                'url' => '/support/map',
            ];
        }

        // 7. Random unread approved educational resource
        $completedIds = UserLearningProgress::where('user_id', $user->id)
            ->whereNotNull('completed_at')
            ->pluck('resource_id')
            ->all();

        $unreadResource = EducationalResource::where('review_status', 'approved')
            ->when(! empty($completedIds), fn ($q) => $q->whereNotIn('id', $completedIds))
            ->inRandomOrder()
            ->first();

        if ($unreadResource) {
            $candidates[] = [
                'key' => 'unread_guide_'.$unreadResource->id,
                'title' => 'Recommended Read for You',
                'body' => "Explore \"{$unreadResource->title}\" in the Mwezi Learn Hub.",
                'url' => "/learn/article/{$unreadResource->slug}",
            ];
        }

        // 8. Myths vs Facts fallback so every active user always has a meaningful option
        $candidates[] = [
            'key' => 'myths_facts_quiz',
            'title' => 'Quick Myth-Buster Quiz',
            'body' => 'Test your menstrual health knowledge in 60 seconds with Myths vs Facts.',
            'url' => '/learn/myths-facts',
        ];

        $fresh = array_values(array_filter(
            $candidates,
            fn (array $item) => ! Cache::has("recommended_recent:{$user->id}:{$item['key']}")
        ));

        $pool = count($fresh) > 0 ? $fresh : $candidates;

        return $pool[array_rand($pool)];
    }

    protected function isUserOnCycles(User $user): bool
    {
        $policy = $user->tierPolicy();
        if (! ($policy['can_use_personal_tracker'] ?? false)) {
            return false;
        }

        $profile = $user->cycleProfile;
        if ($profile instanceof CycleProfile && $profile->has_started_period === false) {
            return false;
        }

        return true;
    }

    protected function hasOptedOut(User $user, string $prefKey): bool
    {
        $prefs = $user->notification_preferences;
        if (! is_array($prefs)) {
            return false;
        }

        if (array_key_exists('push_enabled', $prefs) && $prefs['push_enabled'] === false) {
            return true;
        }

        if (array_key_exists($prefKey, $prefs) && $prefs[$prefKey] === false) {
            return true;
        }

        return false;
    }

    /**
     * @param  array<string, mixed>|null  $status
     * @return array{0: string, 1: string}
     */
    protected function buildCycleReminderCopy(string $slot, bool $alreadyLoggedToday, ?array $status): array
    {
        $phaseHint = $status && ! empty($status['phase'])
            ? " ({$status['phase']})"
            : '';

        if ($alreadyLoggedToday) {
            return match ($slot) {
                'afternoon' => [
                    'Afternoon Flow Check-In',
                    "How is your comfort this afternoon{$phaseHint}? Tap to update your flow or pad changes.",
                ],
                'evening' => [
                    'Evening Comfort Check-In',
                    'Before bed, update today\'s symptoms or flow notes so your tracker stays spot-on.',
                ],
                default => [
                    'Morning Cycle Check-In',
                    'Tap to update today\'s flow, mood, or symptoms in Mwezi.',
                ],
            };
        }

        return match ($slot) {
            'morning' => [
                'Good Morning · Cycle Log',
                "Take 10 seconds to log today's flow, mood, or symptoms{$phaseHint}.",
            ],
            'afternoon' => [
                'Afternoon Cycle Check-In',
                "Haven't logged today yet? Record your energy, mood, or flow in Mwezi.",
            ],
            'evening' => [
                'Evening Cycle Wrap-Up',
                'Log today\'s symptoms or flow before bed to keep your cycle predictions accurate.',
            ],
            default => [
                'Daily Cycle Check-In',
                'Take 10 seconds to log today\'s cycle update in Mwezi.',
            ],
        };
    }
}
