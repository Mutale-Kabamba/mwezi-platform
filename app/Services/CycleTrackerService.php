<?php

namespace App\Services;

use App\Models\CycleLog;
use App\Models\CyclePrediction;
use App\Models\CycleProfile;
use Carbon\Carbon;

class CycleTrackerService
{
    /**
     * Compute live, calendar-accurate cycle day, countdown, phase, and next predicted period.
     * Always rolls forward across cycle boundaries so the countdown never freezes at 14 or 0.
     *
     * @return array{
     *     current_cycle_day: int,
     *     days_until_next: int,
     *     average_cycle_length: int,
     *     average_period_length: int,
     *     phase: string,
     *     phase_description: string,
     *     next_period_date: string,
     *     next_period_ymd: string,
     *     next_period_end_ymd: string,
     *     ovulation_window: array{start: string, peak: string, end: string},
     *     ovulation_status: string,
     *     is_menstrual_phase: bool
     * }
     */
    public function computeStatus(CycleProfile $profile, ?CyclePrediction $prediction = null, ?Carbon $today = null): array
    {
        $today = ($today ? $today->copy() : Carbon::today())->startOfDay();
        $cycleLength = max(21, min(45, (int) ($profile->average_cycle_length ?: ($profile->is_first_year_menarche ? 32 : 28))));
        $periodLength = max(2, min(10, (int) ($profile->average_period_length ?: 5)));

        $anchorStart = $this->resolveAnchorStart($profile, $prediction, $cycleLength, $today);
        $daysSinceStart = (int) $anchorStart->diffInDays($today, false);

        if ($daysSinceStart >= 0) {
            $cyclesElapsed = intdiv($daysSinceStart, $cycleLength);
            $currentCycleStart = $anchorStart->copy()->addDays($cyclesElapsed * $cycleLength);
            $currentCycleDay = ($daysSinceStart % $cycleLength) + 1;
            $nextPeriodStart = $currentCycleStart->copy()->addDays($cycleLength);
            $daysUntilNext = max(1, (int) $today->diffInDays($nextPeriodStart, false));
        } else {
            $currentCycleStart = $anchorStart->copy();
            $currentCycleDay = 1;
            $nextPeriodStart = $anchorStart->copy();
            $daysUntilNext = abs($daysSinceStart);
        }

        $nextPeriodEnd = $nextPeriodStart->copy()->addDays($periodLength);

        // Biological phase boundaries (WHO/ACOG standard)
        $ovPeakDay = max($periodLength + 2, $cycleLength - 14);
        $ovStartDay = max($periodLength + 1, $ovPeakDay - 2);
        $ovEndDay = min($cycleLength - 2, $ovPeakDay + 2);

        $isMenstrual = $currentCycleDay <= $periodLength;

        if ($isMenstrual) {
            $phase = 'Menstrual Phase';
            $phaseDescription = 'Your cycle is active. Prioritize hydration, warm comfort, and restorative rest.';
        } elseif ($currentCycleDay >= $ovStartDay && $currentCycleDay <= $ovEndDay) {
            $phase = 'Ovulation Window';
            $phaseDescription = 'Peak hormonal vitality and natural energy. Stay hydrated and active!';
        } elseif ($currentCycleDay > $ovEndDay) {
            $phase = 'Luteal Phase';
            $phaseDescription = 'Progesterone is rising. Be gentle with yourself and keep your dignity kit ready.';
        } else {
            $phase = 'Follicular Phase';
            $phaseDescription = 'Estrogen is steadily rising. Energy levels and mental focus are naturally high today.';
        }

        if ($currentCycleDay < $ovStartDay) {
            $daysToOv = $ovStartDay - $currentCycleDay;
            $ovulationStatus = "Ovulation in ~{$daysToOv} ".($daysToOv === 1 ? 'day' : 'days');
        } elseif ($currentCycleDay <= $ovEndDay) {
            $ovulationStatus = 'In ovulation window';
        } else {
            $ovulationStatus = "Next cycle in ~{$daysUntilNext} ".($daysUntilNext === 1 ? 'day' : 'days');
        }

        return [
            'current_cycle_day' => $currentCycleDay,
            'days_until_next' => $daysUntilNext,
            'average_cycle_length' => $cycleLength,
            'average_period_length' => $periodLength,
            'phase' => $phase,
            'phase_description' => $phaseDescription,
            'next_period_date' => $nextPeriodStart->format('M d, Y'),
            'next_period_ymd' => $nextPeriodStart->toDateString(),
            'next_period_end_ymd' => $nextPeriodEnd->toDateString(),
            'ovulation_window' => [
                'start' => $currentCycleStart->copy()->addDays($ovStartDay - 1)->toDateString(),
                'peak' => $currentCycleStart->copy()->addDays($ovPeakDay - 1)->toDateString(),
                'end' => $currentCycleStart->copy()->addDays($ovEndDay - 1)->toDateString(),
            ],
            'ovulation_status' => $ovulationStatus,
            'is_menstrual_phase' => $isMenstrual,
        ];
    }

    /**
     * Persist or refresh the user's CyclePrediction row so it always reflects the live next cycle date.
     */
    public function syncPrediction(CycleProfile $profile, ?Carbon $today = null): CyclePrediction
    {
        $status = $this->computeStatus($profile, null, $today);

        return CyclePrediction::updateOrCreate(
            ['user_id' => $profile->user_id],
            [
                'predicted_start_date' => $status['next_period_ymd'],
                'predicted_end_date' => $status['next_period_end_ymd'],
                'ovulation_window' => $status['ovulation_window'],
                'confidence_score' => $profile->is_first_year_menarche ? 0.85 : 0.92,
            ]
        );
    }

    /**
     * Determine whether a bleeding log on $loggedDate should advance/set last_period_start.
     */
    public function shouldUpdateLastPeriodStart(CycleProfile $profile, Carbon $loggedDate, string $flowIntensity): bool
    {
        if (! in_array($flowIntensity, ['light', 'medium', 'heavy'], true)) {
            return false;
        }

        $loggedDay = $loggedDate->copy()->startOfDay();

        // If the user already logged bleeding in the previous 3 days, this is a continuation of the same period.
        $hasRecentBleeding = CycleLog::where('user_id', $profile->user_id)
            ->whereIn('flow_intensity', ['light', 'medium', 'heavy'])
            ->whereDate('logged_date', '>=', $loggedDay->copy()->subDays(3)->toDateString())
            ->whereDate('logged_date', '<', $loggedDay->toDateString())
            ->exists();

        if ($hasRecentBleeding) {
            return false;
        }

        if (! $profile->last_period_start) {
            return true;
        }

        $existingStart = Carbon::parse($profile->last_period_start)->startOfDay();
        $daysApart = (int) $existingStart->diffInDays($loggedDay, false);

        // Allow updating if it's a new cycle (>= 10 days after previous start),
        // OR if the user has never logged any prior bleeding (replacing the initial placeholder date).
        if ($daysApart >= 10) {
            return true;
        }

        $hasOtherBleedingLogs = CycleLog::where('user_id', $profile->user_id)
            ->whereIn('flow_intensity', ['light', 'medium', 'heavy'])
            ->whereDate('logged_date', '!=', $loggedDay->toDateString())
            ->exists();

        return ! $hasOtherBleedingLogs;
    }

    private function resolveAnchorStart(
        CycleProfile $profile,
        ?CyclePrediction $prediction,
        int $cycleLength,
        Carbon $today
    ): Carbon {
        if ($profile->last_period_start) {
            return Carbon::parse($profile->last_period_start)->startOfDay();
        }

        if ($prediction && $prediction->predicted_start_date) {
            return Carbon::parse($prediction->predicted_start_date)->startOfDay()->subDays($cycleLength);
        }

        return $today->copy()->subDays(14);
    }
}
