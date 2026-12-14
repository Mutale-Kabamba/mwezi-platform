<?php

namespace App\Http\Controllers;

use App\Models\CycleLog;
use App\Models\CyclePrediction;
use App\Models\CycleProfile;
use App\Models\MissedCycleLog;
use App\Services\CycleTrackerService;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CycleController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $policy = $user->tierPolicy();

        if (! $policy['can_use_personal_tracker']) {
            if ($policy['can_view_shared_tracker']) {
                return redirect()->route('trusted-circle.companion')
                    ->with('info', "Showing {$policy['shared_tracker_label']}.");
            }

            $msg = $policy['is_tier_1']
                ? 'Your Cycle Tracker will unlock when your period starts. Explore Puberty & Hygiene Guides meanwhile!'
                : 'Personal cycle tracking is not enabled for your profile.';

            return redirect()->route('dashboard')->with('info', $msg);
        }

        $profile = CycleProfile::firstOrCreate(
            ['user_id' => $user->id],
            [
                'average_cycle_length' => 28,
                'average_period_length' => 5,
                'last_period_start' => Carbon::today()->subDays(14)->toDateString(),
            ]
        );

        $logs = CycleLog::where('user_id', $user->id)
            ->where('logged_date', '>=', Carbon::now()->subDays(90)->toDateString())
            ->orderBy('logged_date', 'desc')
            ->get();

        $cycleTracker = app(CycleTrackerService::class);
        $prediction = $cycleTracker->syncPrediction($profile);
        $cycleStatus = $cycleTracker->computeStatus($profile, $prediction);
        $missedCycles = MissedCycleLog::where('user_id', $user->id)
            ->latest('expected_date')
            ->limit(10)
            ->get();

        // Symptoms and Moods catalog for quick-tap selection
        $availableSymptoms = [
            'Cramps', 'Headache', 'Backache', 'Tender Breasts', 'Acne / Breakouts',
            'Bloating', 'Fatigue', 'High Energy', 'Food Cravings', 'Nausea',
        ];

        $availableMoods = [
            'Happy', 'Calm', 'Sensitive', 'Irritable', 'Anxious', 'Confident', 'Tired', 'Energetic',
        ];

        return Inertia::render('Cycle/Index', [
            'profile' => $profile,
            'logs' => $logs,
            'prediction' => $prediction,
            'cycleStatus' => $cycleStatus,
            'missedCycles' => $missedCycles,
            'availableSymptoms' => $availableSymptoms,
            'availableMoods' => $availableMoods,
        ]);
    }

    public function checkIn(Request $request): Response
    {
        $user = $request->user();
        $rawDate = (string) $request->query('date', '');
        try {
            $normalizedDate = $rawDate !== ''
                ? Carbon::parse($rawDate)->toDateString()
                : Carbon::today()->toDateString();
        } catch (\Throwable) {
            $normalizedDate = Carbon::today()->toDateString();
        }

        $existingLog = CycleLog::where('user_id', $user->id)
            ->where(function ($q) use ($normalizedDate) {
                $q->whereDate('logged_date', $normalizedDate)
                    ->orWhere('logged_date', 'like', $normalizedDate.'%');
            })
            ->first();

        return Inertia::render('Cycle/CheckIn', [
            'loggedDate' => $normalizedDate,
            'existingLog' => $existingLog ? [
                'flow_intensity' => $existingLog->flow_intensity,
                'symptoms' => $existingLog->symptoms ?? [],
                'moods' => $existingLog->moods ?? [],
                'private_notes' => $existingLog->private_notes ?? '',
            ] : null,
        ]);
    }

    public function storeLog(Request $request)
    {
        $validated = $request->validate([
            'logged_date' => 'required|date',
            'flow_intensity' => 'required|in:none,spotting,light,medium,heavy',
            'flow_color' => 'nullable|in:bright_red,pink,brown_dark,clear_stretchy,creamy_white,thick_yellowish,dry_sticky',
            'symptoms' => 'nullable|array',
            'moods' => 'nullable|array',
            'pad_changes_count' => 'nullable|integer|min:0|max:20',
            'private_notes' => 'nullable|string|max:1000',
        ]);

        $user = $request->user();
        $normalizedDate = Carbon::parse($validated['logged_date'])->toDateString();

        $log = CycleLog::where('user_id', $user->id)
            ->where(function ($query) use ($normalizedDate) {
                $query->whereDate('logged_date', $normalizedDate)
                    ->orWhere('logged_date', 'like', $normalizedDate.'%');
            })
            ->first();

        $payload = [
            'flow_intensity' => $validated['flow_intensity'],
            'flow_color' => $validated['flow_color'] ?? null,
            'symptoms' => $validated['symptoms'] ?? [],
            'moods' => $validated['moods'] ?? [],
            'pad_changes_count' => $validated['pad_changes_count'] ?? 0,
            'private_notes' => $validated['private_notes'] ?? null,
        ];

        if ($log) {
            $log->update($payload);
        } else {
            $payload['user_id'] = $user->id;
            $payload['logged_date'] = $normalizedDate;
            $log = CycleLog::create($payload);
        }

        // Update profile last_period_start & live prediction when a new bleeding episode is logged
        $profile = CycleProfile::firstOrCreate(
            ['user_id' => $user->id],
            [
                'average_cycle_length' => 28,
                'average_period_length' => 5,
                'last_period_start' => Carbon::today()->subDays(14)->toDateString(),
            ]
        );

        $cycleTracker = app(CycleTrackerService::class);
        $loggedDate = Carbon::parse($normalizedDate)->startOfDay();

        if ($cycleTracker->shouldUpdateLastPeriodStart($profile, $loggedDate, $validated['flow_intensity'])) {
            $profile->update(['last_period_start' => $loggedDate->toDateString()]);

            // Recalculate dynamic rolling cycle average from past 3 to 6 cycles
            $this->recalculateCycleRollingAverage($profile);
            $profile->refresh();
        }

        $cycleTracker->syncPrediction($profile);

        if ($request->expectsJson()) {
            return response()->json([
                'success' => true,
                'log' => $log,
            ], 200);
        }

        return back()->with('success', 'Cycle log saved securely.');
    }

    /**
     * Recalculate dynamic rolling average from previous cycle logs.
     */
    protected function recalculateCycleRollingAverage(CycleProfile $profile): void
    {
        $periodLogs = CycleLog::where('user_id', $profile->user_id)
            ->whereIn('flow_intensity', ['medium', 'heavy'])
            ->orderBy('logged_date', 'asc')
            ->pluck('logged_date')
            ->map(fn ($d) => Carbon::parse($d));

        if ($periodLogs->count() < 2) {
            return;
        }

        $starts = [];
        $lastDate = null;
        foreach ($periodLogs as $date) {
            if (! $lastDate || $lastDate->diffInDays($date) > 5) {
                $starts[] = $date;
            }
            $lastDate = $date;
        }

        if (count($starts) < 2) {
            return;
        }

        $intervals = [];
        for ($i = 1; $i < count($starts); $i++) {
            $diff = $starts[$i - 1]->diffInDays($starts[$i]);
            $minGap = 20;
            $maxGap = $profile->is_first_year_menarche ? 45 : 38;
            if ($diff >= $minGap && $diff <= $maxGap) {
                $intervals[] = $diff;
            }
        }

        if (! empty($intervals)) {
            $recentIntervals = array_slice($intervals, -6);
            $avg = (int) round(array_sum($recentIntervals) / count($recentIntervals));
            if ($avg >= 20 && $avg <= 45) {
                $profile->average_cycle_length = $avg;
                $profile->save();
            }
        }
    }

    public function updateProfile(Request $request)
    {
        $validated = $request->validate([
            'average_cycle_length' => 'required|integer|min:20|max:45',
            'average_period_length' => 'required|integer|min:2|max:10',
            'last_period_start' => 'nullable|date',
            'is_first_year_menarche' => 'nullable|boolean',
            'contraceptive_or_health_notes' => 'nullable|string|max:500',
        ]);

        $user = $request->user();
        $profile = CycleProfile::updateOrCreate(
            ['user_id' => $user->id],
            $validated
        );

        // Recalculate live prediction
        app(CycleTrackerService::class)->syncPrediction($profile);

        return back()->with('success', 'Cycle profile updated.');
    }

    /**
     * Delete a single daily cycle log entry and refresh rolling average.
     */
    public function destroyLog(Request $request, CycleLog $cycleLog)
    {
        if ($cycleLog->user_id !== $request->user()->id) {
            abort(403, 'Unauthorized action.');
        }

        $cycleLog->delete();

        $profile = CycleProfile::where('user_id', $request->user()->id)->first();
        if ($profile) {
            $this->recalculateCycleRollingAverage($profile);
        }

        return back()->with('success', 'Daily log entry removed.');
    }

    /**
     * Log a late or missed cycle with smart cause triage and actionable next steps.
     */
    public function storeMissedCycle(Request $request, CycleTrackerService $cycleTracker)
    {
        $validated = $request->validate([
            'expected_date' => 'required|date',
            'days_late' => 'required|integer|min:1|max:180',
            'possible_causes' => 'nullable|array|max:10',
            'possible_causes.*' => 'string|in:stress,sleep_travel,illness_medication,weight_exercise,teen_calibration,possible_pregnancy,hormonal_pcos',
            'notes' => 'nullable|string|max:1000',
        ]);

        $user = $request->user();
        $profile = CycleProfile::where('user_id', $user->id)->first();
        $causes = $validated['possible_causes'] ?? [];

        $assessment = $cycleTracker->assessMissedCycle(
            (int) $validated['days_late'],
            $causes,
            (bool) ($profile?->is_first_year_menarche ?? false)
        );

        MissedCycleLog::create([
            'user_id' => $user->id,
            'expected_date' => Carbon::parse($validated['expected_date'])->toDateString(),
            'days_late' => (int) $validated['days_late'],
            'delay_band' => $assessment['delay_band'],
            'possible_causes' => $causes,
            'notes' => $validated['notes'] ?? null,
            'guidance_summary' => $assessment['headline'].' — '.$assessment['summary'],
            'recommended_action' => $assessment['recommended_action'],
        ]);

        return back()->with('success', 'Missed cycle logged with personalized guidance.');
    }

    /**
     * Delete a missed cycle log entry.
     */
    public function destroyMissedCycle(Request $request, MissedCycleLog $missedCycleLog)
    {
        if ($missedCycleLog->user_id !== $request->user()->id) {
            abort(403, 'Unauthorized action.');
        }

        $missedCycleLog->delete();

        return back()->with('success', 'Missed cycle entry removed.');
    }

    /**
     * Reset the user's cycle baseline to defaults and clear predictions.
     */
    public function destroyProfile(Request $request)
    {
        $user = $request->user();

        CycleProfile::where('user_id', $user->id)->update([
            'average_cycle_length' => 28,
            'average_period_length' => 5,
            'last_period_start' => null,
            'contraceptive_or_health_notes' => null,
        ]);

        CyclePrediction::where('user_id', $user->id)->delete();

        return back()->with('success', 'Cycle baseline reset to defaults.');
    }
}
