<?php

namespace App\Http\Controllers;

use App\Models\CommunityPost;
use App\Models\CommunityServiceHub;
use App\Models\CommunityTopic;
use App\Models\CycleLog;
use App\Models\CyclePrediction;
use App\Models\CycleProfile;
use App\Models\Donation;
use App\Models\EducationalResource;
use App\Models\HealthReferral;
use App\Models\MythAndFact;
use App\Models\ParentChildMessage;
use App\Models\ProductAndEmergencyRequest;
use App\Models\TrustedConnection;
use App\Models\UserLearningProgress;
use App\Services\ParentEducationCatalog;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if ($user->role === 'admin') {
            return redirect()->route('portal.admin');
        }
        if ($user->role === 'community_partner') {
            return redirect()->route('portal.partner');
        }
        if ($user->role === 'health_reviewer') {
            return redirect()->route('portal.reviewer');
        }

        if ($user->role === 'trusted_contact') {
            ParentEducationCatalog::ensureSeeded();
            CommunityTopic::ensureDefaults();
        }

        // 1. Fetch or initialize Cycle Profile & Prediction
        $profile = CycleProfile::firstOrCreate(
            ['user_id' => $user->id],
            [
                'average_cycle_length' => 28,
                'average_period_length' => 5,
                'last_period_start' => Carbon::now()->subDays(14)->toDateString(),
            ]
        );
        $prediction = CyclePrediction::where('user_id', $user->id)->latest()->first();

        $cycleInfo = [
            'phase' => 'Follicular Phase',
            'days_until_next' => 14,
            'phase_description' => 'Estrogen is steadily rising. Energy levels and mental focus are naturally high today.',
            'next_period_date' => Carbon::now()->addDays(14)->format('M d, Y'),
            'ovulation_status' => 'Ovulation in ~4 days',
            'has_logged_today' => false,
        ];

        if ($prediction) {
            $predictedStart = Carbon::parse($prediction->predicted_start_date);
            $diff = (int) Carbon::now()->diffInDays($predictedStart, false);
            $cycleInfo['days_until_next'] = max(0, $diff);
            $cycleInfo['next_period_date'] = $predictedStart->format('M d, Y');

            if ($diff < 0 && abs($diff) < ($profile?->average_period_length ?? 5)) {
                $cycleInfo['phase'] = 'Menstrual Phase';
                $cycleInfo['phase_description'] = 'Your cycle is active. Prioritize hydration, warm comfort, and restorative rest.';
            } elseif ($diff > 10 && $diff <= 16) {
                $cycleInfo['phase'] = 'Ovulation Window';
                $cycleInfo['phase_description'] = 'Peak hormonal vitality and natural energy. Stay hydrated!';
            } elseif ($diff <= 7 && $diff >= 0) {
                $cycleInfo['phase'] = 'Luteal Phase';
                $cycleInfo['phase_description'] = 'Progesterone is peaking. Be gentle with yourself and prepare your dignity kit.';
            }
        }

        $todayLog = CycleLog::where('user_id', $user->id)
            ->whereDate('logged_date', Carbon::today())
            ->first();

        $cycleInfo['has_logged_today'] = !is_null($todayLog);
        $cycleInfo['today_flow'] = $todayLog ? $todayLog->flow_intensity : null;
        $cycleInfo['today_symptoms'] = $todayLog ? ($todayLog->symptoms ?? []) : [];
        $cycleInfo['today_moods'] = $todayLog ? ($todayLog->moods ?? []) : [];
        $cycleInfo['today_notes'] = $todayLog ? ($todayLog->private_notes ?? '') : '';
        $cycleInfo['is_first_year_menarche'] = (bool) ($profile?->is_first_year_menarche ?? false);
        $cycleInfo['average_cycle_length'] = $profile?->average_cycle_length ?? 28;

        // 2. Recommended Course (strictly excludes courses already completed by this user)
        $completedResourceIds = UserLearningProgress::where('user_id', $user->id)
            ->whereNotNull('completed_at')
            ->pluck('resource_id')
            ->all();

        $featuredQuery = EducationalResource::where('review_status', 'approved')
            ->when(!empty($completedResourceIds), fn ($q) => $q->whereNotIn('id', $completedResourceIds))
            ->when($user->role === 'primary_user', function ($q) {
                $q->where(function ($sq) {
                    $sq->whereNull('audience_persona')
                       ->orWhereNotIn('audience_persona', ['mother_guardian', 'father_guardian', 'donor_sponsor']);
                });
            })
            ->when($user->role === 'donor_sponsor', function ($q) {
                $q->where('audience_persona', 'donor_sponsor');
            })
            ->with('category');

        $featuredArticle = null;
        if ($profile && in_array($profile->preferred_product_type, ['reusable_pads', 'need_supplies'], true)) {
            $featuredArticle = (clone $featuredQuery)
                ->where(function ($q) {
                    $q->where('slug', 'like', '%reusable%')
                      ->orWhere('title', 'like', '%reusable%')
                      ->orWhere('title', 'like', '%washing%');
                })
                ->first();
        }
        if (!$featuredArticle) {
            $featuredArticle = (clone $featuredQuery)->where('is_featured', true)->first()
                ?: (clone $featuredQuery)->latest()->first();
        }

        // 3. User's recent requests
        $recentRequests = ProductAndEmergencyRequest::where('user_id', $user->id)
            ->with('hub')
            ->latest()
            ->take(2)
            ->get();

        // 4. Quick nearby hub status count
        $nearbyHubsCount = CommunityServiceHub::where('verification_status', 'verified')->count();

        $affirmations = [
            'Your cycle is a natural strength and a vital sign of health.',
            'Take pride in caring for your body today with dignity.',
            'Rest when needed, move with joy, and know you are fully supported.',
            'Every stage of your cycle brings unique gifts and intuition.',
        ];
        $dailyTip = $affirmations[date('j') % count($affirmations)];

        // 5. Incoming Companion Invitations & Active Companion / Parent Support Summaries
        $pendingCompanionRequests = TrustedConnection::where('trusted_user_id', $user->id)
            ->where('status', 'pending')
            ->with('primaryUser:id,name')
            ->get();

        $youthApprovedResources = EducationalResource::where('review_status', 'approved')
            ->where(function ($q) {
                $q->whereNull('audience_persona')
                  ->orWhereNotIn('audience_persona', ['mother_guardian', 'father_guardian']);
            })
            ->with('category:id,name,slug')
            ->get(['id', 'category_id', 'title', 'slug', 'summary', 'format', 'audience_persona', 'read_time_minutes']);

        $totalYouthLessons = max(1, $youthApprovedResources->count());

        $companionCareSummaries = TrustedConnection::where('trusted_user_id', $user->id)
            ->where('status', 'active')
            ->with(['primaryUser:id,name,username', 'primaryUser.cycleProfile'])
            ->get()
            ->map(function (TrustedConnection $conn) use ($user, $youthApprovedResources, $totalYouthLessons) {
                $child = $conn->primaryUser;
                $childProfile = $child?->cycleProfile;
                $persona = $conn->resolveParentPersona($user);
                $normPerms = $conn->normalizedPermissions($user);
                $rawPerms = is_array($conn->permissions) ? $conn->permissions : [];
                $childAgeVal = isset($rawPerms['child_age']) ? (int) $rawPerms['child_age'] : null;
                $isUnder15 = (bool) (($rawPerms['child_under_15'] ?? false)
                    || ($rawPerms['child_15_or_below'] ?? false)
                    || (!is_null($childAgeVal) && $childAgeVal <= 15)
                    || in_array($rawPerms['tier'] ?? '', ['tier_1_10_14', 'tier_1_10_13', 'tier_1_8_15'], true)
                    || ($childProfile?->age_band === '10_13_early_teen'));
                $hasStarted = (bool) ($childProfile?->has_started_period ?? false);
                $isFirstYearMenarche = (bool) (($childProfile?->is_first_year_menarche ?? false) || $isUnder15);

                // --- A. Cycle Awareness & Optional Shared Calendar / History ---
                $daysUntil = 14;
                $predictedDate = 'Upcoming Window';
                $predictedEndDate = null;
                $phase = 'Wellness Phase';
                $phaseDesc = 'Cycle awareness is shared based on your child\'s comfort and permissions.';
                $supportReminder = $hasStarted
                    ? 'Keep sanitary pads, clean soap, and warm comfort options stocked at home.'
                    : 'Pre-menarche stage: focus on gentle puberty conversations and preparing a school starter pouch.';
                $sharedCalendar = null;
                $cycleHistory = [];

                if ($normPerms['cycle_phase'] && $child) {
                    $prediction = CyclePrediction::where('user_id', $child->id)->latest()->first();
                    $periodLength = (int) ($childProfile?->average_period_length ?? 5);

                    if ($prediction && $hasStarted) {
                        $start = Carbon::parse($prediction->predicted_start_date);
                        $end = $prediction->predicted_end_date
                            ? Carbon::parse($prediction->predicted_end_date)
                            : (clone $start)->addDays(max(1, $periodLength - 1));
                        $diff = (int) Carbon::now()->diffInDays($start, false);
                        $daysUntil = max(0, $diff);
                        $predictedDate = $start->format('M d, Y');
                        $predictedEndDate = $end->format('M d, Y');

                        if ($diff < 0 && abs($diff) < $periodLength) {
                            $phase = $persona === 'male_parent' ? 'Active Period Window' : 'Menstrual Phase';
                            $phaseDesc = 'Period window is active. Prioritize rest, hydration, clean supplies, and patience.';
                            $supportReminder = 'Active period days: ensure sanitary pads, clean water/soap, and warm tea or rest are available.';
                        } elseif ($diff <= 7 && $diff >= 0) {
                            $phase = $persona === 'male_parent' ? 'Approaching Window' : 'Luteal Phase';
                            $phaseDesc = 'Next period window is approaching soon. Great time to check school & household pad supplies.';
                            $supportReminder = "Next period expected in ~{$daysUntil} days ({$predictedDate}) — check sanitary pads and school pouch supplies.";
                        } else {
                            // Never expose ovulation/fertility terminology on parent dashboards
                            $phase = $persona === 'male_parent' ? 'Regular Cycle Window' : 'Follicular / Mid-Cycle';
                            $phaseDesc = 'Steady energy window between periods. Great time to explore a learning module together.';
                        }
                    }

                    // Build privacy-safe shared calendar & cycle history (dates ONLY — zero notes/symptoms/flow details)
                    if (($normPerms['share_calendar_dates'] || $normPerms['share_cycle_history']) && $hasStarted) {
                        $periodDateStrings = CycleLog::where('user_id', $child->id)
                            ->where('flow_intensity', '!=', 'none')
                            ->where('logged_date', '>=', Carbon::now()->subDays(120)->toDateString())
                            ->orderBy('logged_date')
                            ->pluck('logged_date')
                            ->map(fn ($d) => Carbon::parse($d)->toDateString())
                            ->values()
                            ->all();

                        // Group consecutive period dates (gap <= 2 days) into clean episodes
                        $episodes = [];
                        foreach ($periodDateStrings as $dateStr) {
                            $dt = Carbon::parse($dateStr);
                            if (empty($episodes)) {
                                $episodes[] = ['start' => $dt, 'end' => $dt];
                            } else {
                                $lastIdx = count($episodes) - 1;
                                if ($episodes[$lastIdx]['end']->diffInDays($dt) <= 2) {
                                    $episodes[$lastIdx]['end'] = $dt;
                                } else {
                                    $episodes[] = ['start' => $dt, 'end' => $dt];
                                }
                            }
                        }

                        if ($normPerms['share_calendar_dates']) {
                            $predictedDates = [];
                            if (!empty($prediction) && $prediction->predicted_start_date) {
                                $pStart = Carbon::parse($prediction->predicted_start_date);
                                $pEnd = $prediction->predicted_end_date
                                    ? Carbon::parse($prediction->predicted_end_date)
                                    : (clone $pStart)->addDays(max(1, $periodLength - 1));
                                $cursor = clone $pStart;
                                while ($cursor->lte($pEnd) && count($predictedDates) < 12) {
                                    $predictedDates[] = $cursor->toDateString();
                                    $cursor->addDay();
                                }
                            }

                            $latestEpisode = !empty($episodes) ? $episodes[count($episodes) - 1] : null;
                            $now = Carbon::now();
                            $sharedCalendar = [
                                'year' => $now->year,
                                'month' => $now->month, // 1-12
                                'month_label' => $now->format('F Y'),
                                'logged_period_dates' => $periodDateStrings,
                                'predicted_period_dates' => $predictedDates,
                                'latest_start_date' => $latestEpisode ? $latestEpisode['start']->format('M d, Y') : null,
                                'latest_end_date' => $latestEpisode ? $latestEpisode['end']->format('M d, Y') : null,
                            ];
                        }

                        if ($normPerms['share_cycle_history'] && !empty($episodes)) {
                            $recentEpisodes = array_slice($episodes, -4);
                            $prevStart = null;
                            foreach ($recentEpisodes as $ep) {
                                $cycleGap = $prevStart ? (int) $prevStart->diffInDays($ep['start']) : null;
                                $prevStart = $ep['start'];
                                $cycleHistory[] = [
                                    'month_label' => $ep['start']->format('M Y'),
                                    'start_date' => $ep['start']->format('M d'),
                                    'end_date' => $ep['end']->format('M d'),
                                    'duration_days' => (int) $ep['start']->diffInDays($ep['end']) + 1,
                                    'cycle_length_days' => $cycleGap,
                                ];
                            }
                            $cycleHistory = array_reverse($cycleHistory);
                        }
                    }
                } else {
                    $predictedDate = 'Private';
                }

                // --- B. Daughter's Learning Progress & Milestones ---
                $learningSummary = [
                    'shared' => $normPerms['share_learning_progress'],
                    'completed_count' => 0,
                    'in_progress_count' => 0,
                    'total_available_count' => $totalYouthLessons,
                    'overall_percent' => 0,
                    'completed_modules' => [],
                    'in_progress_modules' => [],
                    'topics_overview' => [],
                    'needs_attention_topics' => [],
                    'co_learning_recommendations' => [],
                ];

                if ($normPerms['share_learning_progress'] && $child) {
                    $progressRows = UserLearningProgress::where('user_id', $child->id)
                        ->with(['resource:id,category_id,title,slug,summary,format,read_time_minutes', 'resource.category:id,name,slug'])
                        ->latest('updated_at')
                        ->get();

                    $completedRows = $progressRows->filter(fn ($p) => !is_null($p->completed_at) && $p->resource);
                    $inProgressRows = $progressRows->filter(fn ($p) => is_null($p->completed_at) && ($p->progress_percent ?? 0) > 0 && $p->resource);
                    $lowScoreRows = $progressRows->filter(fn ($p) => !is_null($p->quiz_score) && $p->quiz_score < 70 && $p->resource);

                    $completedIds = $completedRows->pluck('resource_id')->all();

                    // Group by topic/category for clean Father & Mother milestone views
                    $topicBuckets = [];
                    foreach ($progressRows as $row) {
                        if (!$row->resource) {
                            continue;
                        }
                        $catName = $row->resource->category?->name ?? 'Menstrual Health';
                        if (!isset($topicBuckets[$catName])) {
                            $topicBuckets[$catName] = ['topic' => $catName, 'completed' => 0, 'in_progress' => 0];
                        }
                        if ($row->completed_at) {
                            $topicBuckets[$catName]['completed']++;
                        } else {
                            $topicBuckets[$catName]['in_progress']++;
                        }
                    }

                    $needsAttentionTopics = $inProgressRows->merge($lowScoreRows)
                        ->map(fn ($r) => $r->resource?->category?->name ?: $r->resource?->title)
                        ->filter()
                        ->unique()
                        ->values()
                        ->take(3)
                        ->all();

                    $coLearning = $youthApprovedResources
                        ->reject(fn ($res) => in_array($res->id, $completedIds, true))
                        ->take(1)
                        ->map(fn ($res) => [
                            'id' => $res->id,
                            'title' => $res->title,
                            'slug' => $res->slug,
                            'summary' => $res->summary,
                            'format' => $res->format,
                            'category_name' => $res->category?->name ?? 'Guide',
                            'read_time_minutes' => $res->read_time_minutes,
                        ])
                        ->values()
                        ->all();

                    $learningSummary = [
                        'shared' => true,
                        'completed_count' => $completedRows->count(),
                        'in_progress_count' => $inProgressRows->count(),
                        'total_available_count' => $totalYouthLessons,
                        'overall_percent' => min(100, (int) round(($completedRows->count() / $totalYouthLessons) * 100)),
                        // Mother gets full module titles; Father primarily sees general topic milestones (plus optional module titles)
                        'completed_modules' => $persona === 'male_parent'
                            ? []
                            : $completedRows->take(4)->map(fn ($p) => [
                                'id' => $p->resource->id,
                                'title' => $p->resource->title,
                                'slug' => $p->resource->slug,
                                'category_name' => $p->resource->category?->name ?? 'Lesson',
                                'completed_at_human' => $p->completed_at?->diffForHumans(),
                            ])->values()->all(),
                        'in_progress_modules' => $persona === 'male_parent'
                            ? []
                            : $inProgressRows->take(3)->map(fn ($p) => [
                                'id' => $p->resource->id,
                                'title' => $p->resource->title,
                                'slug' => $p->resource->slug,
                                'progress_percent' => $p->progress_percent,
                                'category_name' => $p->resource->category?->name ?? 'Lesson',
                            ])->values()->all(),
                        'topics_overview' => array_values($topicBuckets),
                        'needs_attention_topics' => $needsAttentionTopics,
                        'co_learning_recommendations' => $coLearning,
                    ];
                }

                // --- C. Parent–Child Communication Summary ---
                $unreadCount = ParentChildMessage::where('trusted_connection_id', $conn->id)
                    ->where('recipient_id', $user->id)
                    ->whereNull('read_at')
                    ->count();

                $pendingSupportRequests = ParentChildMessage::where('trusted_connection_id', $conn->id)
                    ->where('message_type', 'support_request')
                    ->whereIn('request_status', ['pending', 'acknowledged'])
                    ->latest()
                    ->take(3)
                    ->get()
                    ->map(fn (ParentChildMessage $m) => [
                        'id' => $m->id,
                        'request_category' => $m->request_category,
                        'request_status' => $m->request_status,
                        'response_note' => $m->response_note,
                        'body' => $m->body,
                        'created_at_human' => $m->created_at?->diffForHumans() ?? 'Recently',
                    ])
                    ->values()
                    ->all();

                return [
                    'connection_id' => $conn->id,
                    'child_id' => $child?->id,
                    'primary_name' => $child?->name ?: ($conn->contact_name ?: 'Loved One'),
                    'relationship' => $conn->relationship,
                    'persona' => $persona,
                    'child_age' => $rawPerms['child_age'] ?? null,
                    'is_under_15' => $isUnder15,
                    'has_started_period' => $hasStarted,
                    'is_first_year_menarche' => $isFirstYearMenarche,
                    'average_cycle_length' => $childProfile?->average_cycle_length ?? 28,
                    'average_period_length' => $childProfile?->average_period_length ?? 5,
                    'cycle_shared' => $normPerms['cycle_phase'],
                    'phase' => $phase,
                    'phase_description' => $phaseDesc,
                    'support_reminder' => $supportReminder,
                    'days_until_next' => $daysUntil,
                    'predicted_start_date' => $predictedDate,
                    'predicted_end_date' => $predictedEndDate,
                    'shared_calendar' => $sharedCalendar,
                    'cycle_history' => $cycleHistory,
                    'learning' => $learningSummary,
                    'unread_messages_count' => $unreadCount,
                    'pending_support_requests' => $pendingSupportRequests,
                    'permissions' => array_merge($rawPerms, $normPerms),
                    'normalized_permissions' => $normPerms,
                ];
            });

        // Build Parent Learning Tracks & Perspective Payload for Parent Accounts
        $parentDashboard = null;
        if ($user->role === 'trusted_contact') {
            $firstParentSummary = $companionCareSummaries->first(fn ($s) => in_array($s['persona'], ['female_parent', 'male_parent'], true));
            $resolvedParentPersona = $firstParentSummary['persona']
                ?? (($user->gender === 'male') ? 'male_parent' : 'female_parent');

            $mapResource = fn (EducationalResource $r) => [
                'id' => $r->id,
                'title' => $r->title,
                'slug' => $r->slug,
                'summary' => $r->summary,
                'format' => $r->format,
                'read_time_minutes' => $r->read_time_minutes,
                'audience_persona' => $r->audience_persona,
            ];

            // Exclude guides already completed by this parent, and recommend just 1 uncompleted course per category
            $uncompletedParentGuides = EducationalResource::where('review_status', 'approved')
                ->whereIn('audience_persona', ['mother_guardian', 'hygiene_guide', 'disposal_guide', 'father_guardian'])
                ->when(!empty($completedResourceIds), fn ($q) => $q->whereNotIn('id', $completedResourceIds))
                ->orderBy('module_order')
                ->get();

            $allParentCounts = EducationalResource::where('review_status', 'approved')
                ->whereIn('audience_persona', ['mother_guardian', 'hygiene_guide', 'disposal_guide', 'father_guardian'])
                ->selectRaw('audience_persona, COUNT(*) as total')
                ->groupBy('audience_persona')
                ->pluck('total', 'audience_persona');

            $parentTopic = CommunityTopic::where('slug', 'parent-family-support')->first();
            $parentCommunityPostsCount = $parentTopic
                ? CommunityPost::where('topic_id', $parentTopic->id)->where('moderation_status', 'approved')->count()
                : 0;

            $parentDashboard = [
                'persona' => $resolvedParentPersona,
                'tracks' => [
                    'mother_centre' => $uncompletedParentGuides->where('audience_persona', 'mother_guardian')->take(1)->map($mapResource)->values(),
                    'hygiene_education' => $uncompletedParentGuides->where('audience_persona', 'hygiene_guide')->take(1)->map($mapResource)->values(),
                    'disposal_education' => $uncompletedParentGuides->where('audience_persona', 'disposal_guide')->take(1)->map($mapResource)->values(),
                    'father_centre' => $uncompletedParentGuides->where('audience_persona', 'father_guardian')->take(1)->map($mapResource)->values(),
                ],
                'track_totals' => [
                    'mother_centre' => (int) ($allParentCounts['mother_guardian'] ?? 0),
                    'hygiene_education' => (int) ($allParentCounts['hygiene_guide'] ?? 0),
                    'disposal_education' => (int) ($allParentCounts['disposal_guide'] ?? 0),
                    'father_centre' => (int) ($allParentCounts['father_guardian'] ?? 0),
                ],
                'track_uncompleted_counts' => [
                    'mother_centre' => $uncompletedParentGuides->where('audience_persona', 'mother_guardian')->count(),
                    'hygiene_education' => $uncompletedParentGuides->where('audience_persona', 'hygiene_guide')->count(),
                    'disposal_education' => $uncompletedParentGuides->where('audience_persona', 'disposal_guide')->count(),
                    'father_centre' => $uncompletedParentGuides->where('audience_persona', 'father_guardian')->count(),
                ],
                'parent_community_slug' => 'parent-family-support',
                'parent_community_posts_count' => $parentCommunityPostsCount,
            ];
        }

        // Daughter's Family Connect summary (if she has active parents/guardians linked)
        $familyConnectSummary = null;
        if ($user->role === 'primary_user') {
            $myActiveConnections = TrustedConnection::where('primary_user_id', $user->id)
                ->where('status', 'active')
                ->whereNotNull('trusted_user_id')
                ->with('trustedUser:id,name')
                ->get();

            if ($myActiveConnections->isNotEmpty()) {
                $unreadFromParents = ParentChildMessage::whereIn('trusted_connection_id', $myActiveConnections->pluck('id'))
                    ->where('recipient_id', $user->id)
                    ->whereNull('read_at')
                    ->count();

                $familyConnectSummary = [
                    'active_connections_count' => $myActiveConnections->count(),
                    'unread_count' => $unreadFromParents,
                    'first_connection_id' => $myActiveConnections->first()->id,
                    'companions' => $myActiveConnections->map(fn ($c) => [
                        'connection_id' => $c->id,
                        'name' => $c->trustedUser?->name ?: $c->contact_name,
                        'relationship' => $c->relationship,
                    ])->values(),
                ];
            }
        }

        // 6. Role-Specific Operational Management Data
        $partnerManagement = null;
        if ($user->role === 'community_partner' || $user->role === 'admin') {
            $hub = CommunityServiceHub::where('manager_user_id', $user->id)->first()
                ?? ($user->role === 'admin' ? CommunityServiceHub::first() : null);

            if ($hub) {
                $pendingHubRequests = ProductAndEmergencyRequest::where('assigned_hub_id', $hub->id)
                    ->whereIn('status', ['submitted', 'acknowledged'])
                    ->with('user:id,name,phone')
                    ->latest()
                    ->get();

                $partnerManagement = [
                    'hub_id' => $hub->id,
                    'hub_name' => $hub->organization_name,
                    'hub_type' => $hub->hub_type,
                    'location' => "{$hub->district}, {$hub->province}",
                    'free_pads_qty' => $hub->free_pads_qty ?? 0,
                    'emergency_kits_qty' => $hub->emergency_kits_qty ?? 0,
                    'reusable_pads_stock' => $hub->current_reusable_pads_stock ?? 0,
                    'stock_status' => $hub->free_pad_stock_level ?? 'in_stock',
                    'pending_requests_count' => $pendingHubRequests->count(),
                    'recent_pending_requests' => $pendingHubRequests->take(3),
                ];
            }
        }

        $reviewerManagement = null;
        if ($user->role === 'health_reviewer' || $user->role === 'admin') {
            $pendingArticles = EducationalResource::where('review_status', 'pending_medical_review')
                ->with('category')
                ->latest()
                ->get();

            $reviewerManagement = [
                'pending_articles_count' => $pendingArticles->count(),
                'approved_articles_count' => EducationalResource::where('review_status', 'approved')->count(),
                'myths_count' => MythAndFact::count(),
                'referrals_count' => HealthReferral::where('status', 'referred')->count(),
                'recent_pending_articles' => $pendingArticles->take(3),
            ];
        }

        $sponsorDashboard = null;
        if ($user->role === 'donor_sponsor') {
            \App\Services\SponsorEducationCatalog::ensureSeeded();
            $sponsorModules = EducationalResource::where('review_status', 'approved')
                ->where('audience_persona', 'donor_sponsor')
                ->orderBy('module_order')
                ->get(['id', 'title', 'slug', 'summary', 'format', 'read_time_minutes']);

            $completedSponsorIds = UserLearningProgress::where('user_id', $user->id)
                ->whereIn('resource_id', $sponsorModules->pluck('id'))
                ->whereNotNull('completed_at')
                ->pluck('resource_id')
                ->all();

            $nextSponsorLesson = $sponsorModules
                ->reject(fn ($m) => in_array($m->id, $completedSponsorIds, true))
                ->first();

            $sponsorDashboard = [
                'matrix' => [
                    'total_donated_zmw' => (float) Donation::where('payment_status', 'completed')->sum('amount_zmw'),
                    'girls_supported' => (int) Donation::where('payment_status', 'completed')->sum('girls_supported_count'),
                    'verified_hubs_count' => CommunityServiceHub::where('verification_status', 'verified')->count(),
                    'my_donated_zmw' => (float) Donation::where('donor_user_id', $user->id)->where('payment_status', 'completed')->sum('amount_zmw'),
                    'my_girls_supported' => (int) Donation::where('donor_user_id', $user->id)->where('payment_status', 'completed')->sum('girls_supported_count'),
                    'my_pledges_count' => Donation::where('donor_user_id', $user->id)->count(),
                ],
                'learning' => [
                    'total_count' => $sponsorModules->count(),
                    'completed_count' => count($completedSponsorIds),
                    'percent' => $sponsorModules->count() > 0
                        ? (int) round((count($completedSponsorIds) / $sponsorModules->count()) * 100)
                        : 0,
                    'recommended' => $nextSponsorLesson,
                    'modules' => $sponsorModules->map(fn ($m) => [
                        'id' => $m->id,
                        'title' => $m->title,
                        'slug' => $m->slug,
                        'summary' => $m->summary,
                        'format' => $m->format,
                        'read_time_minutes' => $m->read_time_minutes,
                        'completed' => in_array($m->id, $completedSponsorIds, true),
                    ])->values(),
                ],
            ];
        }

        return Inertia::render('Dashboard', [
            'cycleInfo' => $cycleInfo,
            'cycleProfile' => $profile,
            'todayLog' => $todayLog,
            'featuredArticle' => $featuredArticle,
            'recentRequests' => $recentRequests,
            'nearbyHubsCount' => $nearbyHubsCount,
            'dailyTip' => $dailyTip,
            'pendingCompanionRequests' => $pendingCompanionRequests,
            'companionCareSummaries' => $companionCareSummaries,
            'parentDashboard' => $parentDashboard,
            'familyConnectSummary' => $familyConnectSummary,
            'partnerManagement' => $partnerManagement,
            'reviewerManagement' => $reviewerManagement,
            'sponsorDashboard' => $sponsorDashboard,
        ]);
    }
}
