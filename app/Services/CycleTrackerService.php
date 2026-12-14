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

    /**
     * Smart clinical & self-care assessment for a late or missed cycle based on days late and possible causes.
     *
     * @param  array<int, string>  $causes
     * @return array{
     *     delay_band: string,
     *     headline: string,
     *     summary: string,
     *     recommended_action: string,
     *     next_steps: array<int, string>,
     *     cause_notes: array<int, string>
     * }
     */
    public function assessMissedCycle(int $daysLate, array $causes = [], bool $isFirstYearMenarche = false): array
    {
        $daysLate = max(1, $daysLate);

        if ($daysLate <= 3) {
            $band = '1_3';
            $headline = '1–3 Days Late · Normal Natural Variation';
            $summary = 'A 1 to 3 day shift is very common and usually part of a healthy cycle rhythm.';
            $action = 'monitor';
            $nextSteps = [
                'Keep logging daily symptoms and fluid color so Mwezi refines your average.',
                'Prioritize hydration, warm rest, and balanced meals over the next 48 hours.',
                'If your period starts, tap "Manage Cycle" or log today\'s flow to reset Day 1.',
            ];
        } elseif ($daysLate <= 5) {
            $band = '3_5';
            $headline = '3–5 Days Late · Mild Delay';
            $summary = 'Mild delays of 3–5 days often happen after exams, emotional stress, travel, poor sleep, or a recent cold.';
            $action = 'self_care';
            $nextSteps = [
                'Check if you noticed clear stretchy fluid later than usual — late ovulation shifts your period by the same number of days.',
                'Reduce stress where possible, rest well, and keep a pad handy just in case.',
                'Chat with Luna AI if you also have strong cramps, dizziness, or unusual discharge.',
            ];
        } elseif ($daysLate <= 10) {
            $band = '5_10';
            $headline = '5–10 Days Late · Moderate Delay';
            $summary = 'A 5–10 day delay deserves a closer look at recent stress, routine/weight shifts, medication, or possible pregnancy.';
            $action = 'test_or_luna';
            $nextSteps = [
                'If there is any chance of pregnancy, take a urine pregnancy test (most accurate 7+ days after a missed period).',
                'Review recent changes in diet, intense sports, illness, or new medications.',
                'Ask Luna AI for personalized guidance, or speak with a youth-friendly nurse if you have pelvic pain or fever.',
            ];
        } elseif ($daysLate <= 30) {
            $band = '10_30';
            $headline = '10–30 Days Late · Extended Delay';
            $summary = 'Being more than 10 days late can be caused by prolonged stress, hormonal shifts (such as PCOS or thyroid changes), low iron/weight loss, or pregnancy.';
            $action = 'clinic_visit';
            $nextSteps = [
                'Take a pregnancy test if applicable to get clear answers early.',
                'Visit a nearby youth-friendly clinic or health hub for a simple check-up (hemoglobin, thyroid, or hormone check).',
                'Use the Hub Locator in Mwezi to find a confidential, supportive clinic near you.',
            ];
        } else {
            $band = '30_plus';
            $headline = '30+ Days · Missed Full Cycle';
            $summary = 'Missing a full cycle (or multiple cycles in a row) should be evaluated by a healthcare provider to rule out pregnancy, anemia, thyroid issues, or hormonal imbalance.';
            $action = 'clinic_visit';
            $nextSteps = [
                'Book or walk into a youth-friendly health clinic for a confidential check-up.',
                'Bring your Mwezi Cycle Timeline/PDF summary so the clinician can see your recent pattern.',
                'If you experience severe abdominal pain, heavy sudden bleeding, or fainting, seek urgent care right away.',
            ];
        }

        $causeMap = [
            'stress' => 'High stress raises cortisol, which can temporarily pause the brain signals that trigger ovulation.',
            'sleep_travel' => 'Disrupted sleep schedules or travel can shift your body clock and delay ovulation by several days.',
            'illness_medication' => 'Recent fever, infection, malaria, or certain medications (including emergency contraception) commonly shift a cycle.',
            'weight_exercise' => 'Sudden weight loss, under-eating, or intense sports training can lower estrogen and pause bleeding.',
            'teen_calibration' => 'In the first 1–2 years after your first period, cycles naturally vary between 21 and 45 days as hormones mature.',
            'possible_pregnancy' => 'If pregnancy is possible, taking a simple urine test at home or a confidential clinic gives clarity right away.',
            'hormonal_pcos' => 'Conditions like PCOS or thyroid imbalance often cause irregular or skipped cycles and respond well to medical support.',
        ];

        $causeNotes = [];
        foreach ($causes as $cause) {
            if (isset($causeMap[$cause])) {
                $causeNotes[] = $causeMap[$cause];
            }
        }

        if ($isFirstYearMenarche && ! in_array('teen_calibration', $causes, true)) {
            $causeNotes[] = $causeMap['teen_calibration'];
        }

        return [
            'delay_band' => $band,
            'headline' => $headline,
            'summary' => $summary,
            'recommended_action' => $action,
            'next_steps' => $nextSteps,
            'cause_notes' => $causeNotes,
        ];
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
