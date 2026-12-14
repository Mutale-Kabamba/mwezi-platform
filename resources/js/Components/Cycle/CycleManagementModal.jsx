import React, { useMemo, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppModal from '@/Components/AppModal';
import {
    AlertCircle,
    Calendar,
    Check,
    MapPin,
    SlidersHorizontal,
    Sparkles,
    Trash2,
} from 'lucide-react';

const DELAY_PRESETS = [
    { id: '1_3', label: '1–3 days', days: 2 },
    { id: '3_5', label: '3–5 days', days: 4 },
    { id: '5_10', label: '5–10 days', days: 7 },
    { id: '10_30', label: '10–30 days', days: 15 },
    { id: '30_plus', label: '30+ days', days: 35 },
];

const CAUSE_OPTIONS = [
    { id: 'stress', label: 'Stress / Exams' },
    { id: 'sleep_travel', label: 'Sleep / Travel shift' },
    { id: 'illness_medication', label: 'Illness / Medication' },
    { id: 'weight_exercise', label: 'Diet / Weight / Sports' },
    { id: 'teen_calibration', label: 'First 1–2 yrs of periods' },
    { id: 'possible_pregnancy', label: 'Possible pregnancy' },
    { id: 'hormonal_pcos', label: 'Hormonal / PCOS / Thyroid' },
];

function buildSmartTriage(daysLate, causes, isFirstYearMenarche) {
    const days = Math.max(1, Number(daysLate) || 1);
    let headline = '';
    let summary = '';
    let severity = 'calm';
    let steps = [];

    if (days <= 3) {
        headline = '1–3 Days Late · Normal Variation';
        summary = 'A 1–3 day shift is very common and usually part of a healthy cycle rhythm.';
        severity = 'calm';
        steps = [
            'Keep logging daily symptoms and fluid color so Mwezi refines your average.',
            'Rest, hydrate, and wait 48–72 hours before worrying.',
        ];
    } else if (days <= 5) {
        headline = '3–5 Days Late · Mild Delay';
        summary = 'Often linked to exams, stress, travel, poor sleep, or late ovulation.';
        severity = 'mild';
        steps = [
            'Check when you noticed clear stretchy fluid — late ovulation shifts your period by the same days.',
            'Keep a pad handy and ask Luna AI if you feel unusual pain.',
        ];
    } else if (days <= 10) {
        headline = '5–10 Days Late · Moderate Delay';
        summary = 'Worth checking recent stress, weight/diet shifts, medication, or possible pregnancy.';
        severity = 'moderate';
        steps = [
            'If pregnancy is possible, take a urine pregnancy test (most accurate 7+ days after a missed period).',
            'Chat with Luna AI or check in with a youth-friendly nurse if you have pelvic pain or fever.',
        ];
    } else if (days <= 30) {
        headline = '10–30 Days Late · Extended Delay';
        summary = 'Extended delays can stem from prolonged stress, low iron/weight loss, PCOS/thyroid shifts, or pregnancy.';
        severity = 'high';
        steps = [
            'Take a pregnancy test if applicable for early clarity.',
            'Visit a nearby clinic or health hub for a simple check-up (hemoglobin, thyroid, or hormones).',
        ];
    } else {
        headline = '30+ Days · Missed Full Cycle';
        summary = 'Missing a full cycle (or several in a row) should be reviewed by a healthcare provider.';
        severity = 'high';
        steps = [
            'Visit a youth-friendly health clinic for a confidential check-up.',
            'Bring your Mwezi Cycle Timeline so the clinician can review your pattern.',
        ];
    }

    const causeHints = [];
    if (causes.includes('stress')) {
        causeHints.push('Stress raises cortisol, which can temporarily pause ovulation signals.');
    }
    if (causes.includes('sleep_travel')) {
        causeHints.push('Sleep or travel changes shift your body clock and delay ovulation.');
    }
    if (causes.includes('illness_medication')) {
        causeHints.push('Recent fever, infection, malaria, or emergency contraception commonly shifts bleeding.');
    }
    if (causes.includes('weight_exercise')) {
        causeHints.push('Sudden weight loss, under-eating, or intense training can lower estrogen.');
    }
    if (causes.includes('possible_pregnancy')) {
        causeHints.push('A simple urine test at home or a confidential clinic gives clear answers right away.');
    }
    if (causes.includes('hormonal_pcos')) {
        causeHints.push('PCOS and thyroid shifts commonly cause skipped cycles and respond well to medical care.');
    }
    if (isFirstYearMenarche || causes.includes('teen_calibration')) {
        causeHints.push('In the first 1–2 years after starting periods, cycles naturally vary between 21–45 days.');
    }

    return { headline, summary, severity, steps, causeHints };
}

export default function CycleManagementModal({
    open,
    onClose,
    initialTab = 'settings',
    profile,
    prediction,
    missedCycles = [],
}) {
    const [tab, setTab] = useState(initialTab);

    const extractYmd = (d) => (d ? String(d).trim().split('T')[0].split(' ')[0] : '');

    const settingsForm = useForm({
        last_period_start: extractYmd(profile?.last_period_start),
        average_period_length: profile?.average_period_length || 5,
        average_cycle_length: profile?.average_cycle_length || 28,
        is_first_year_menarche: Boolean(profile?.is_first_year_menarche),
    });

    const missedForm = useForm({
        expected_date: extractYmd(prediction?.predicted_start_date) || new Date().toISOString().split('T')[0],
        days_late: 4,
        possible_causes: [],
        notes: '',
    });

    const toggleCause = (id) => {
        const current = missedForm.data.possible_causes || [];
        missedForm.setData(
            'possible_causes',
            current.includes(id) ? current.filter((c) => c !== id) : [...current, id]
        );
    };

    const triage = useMemo(
        () =>
            buildSmartTriage(
                missedForm.data.days_late,
                missedForm.data.possible_causes,
                Boolean(profile?.is_first_year_menarche)
            ),
        [missedForm.data.days_late, missedForm.data.possible_causes, profile?.is_first_year_menarche]
    );

    const handleSaveSettings = (e) => {
        e.preventDefault();
        settingsForm.post(route('cycle.profile.update'), {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    const handleSaveMissed = (e) => {
        e.preventDefault();
        missedForm.post(route('cycle.missed.store'), {
            preserveScroll: true,
            onSuccess: () => {
                missedForm.setData({ ...missedForm.data, notes: '' });
            },
        });
    };

    return (
        <AppModal open={open} onClose={onClose} title="Manage Cycle">
            <div className="space-y-3.5">
                {/* M3 Segmented Tab Switcher */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-m3-surface-container">
                    <button
                        type="button"
                        onClick={() => setTab('settings')}
                        className={`min-h-9 px-3 rounded-full text-m3-label-m flex items-center justify-center gap-1.5 transition ${
                            tab === 'settings'
                                ? 'bg-m3-primary text-m3-on-primary'
                                : 'text-m3-on-surface-variant'
                        }`}
                    >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>Cycle Setup</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('missed')}
                        className={`min-h-9 px-3 rounded-full text-m3-label-m flex items-center justify-center gap-1.5 transition ${
                            tab === 'missed'
                                ? 'bg-m3-primary text-m3-on-primary'
                                : 'text-m3-on-surface-variant'
                        }`}
                    >
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Missed / Late</span>
                    </button>
                </div>

                {/* TAB 1: FIRST DAY OF CYCLE & MAX PERIOD DAYS */}
                {tab === 'settings' && (
                    <form onSubmit={handleSaveSettings} className="space-y-3">
                        <div>
                            <label htmlFor="first-day-cycle" className="block text-m3-label-m text-m3-on-surface mb-1">
                                First Day of Last Cycle (Day 1)
                            </label>
                            <div className="relative">
                                <input
                                    id="first-day-cycle"
                                    type="date"
                                    required
                                    value={settingsForm.data.last_period_start}
                                    onChange={(e) => settingsForm.setData('last_period_start', e.target.value)}
                                    className="w-full px-3 py-2 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-m text-m3-on-surface focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                                />
                            </div>
                            <p className="text-[11px] text-m3-on-surface-variant mt-1">
                                Sets Day 1 on your cycle wheel and recalculates your next expected period.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <div>
                                <label htmlFor="max-period-days" className="block text-m3-label-m text-m3-on-surface mb-1">
                                    Max Period Days
                                </label>
                                <input
                                    id="max-period-days"
                                    type="number"
                                    min={2}
                                    max={10}
                                    required
                                    value={settingsForm.data.average_period_length}
                                    onChange={(e) => settingsForm.setData('average_period_length', Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-m text-m3-on-surface font-semibold"
                                />
                                <span className="text-[10px] text-m3-on-surface-variant">Usually 3–7 days</span>
                            </div>

                            <div>
                                <label htmlFor="avg-cycle-days" className="block text-m3-label-m text-m3-on-surface mb-1">
                                    Cycle Length (Days)
                                </label>
                                <input
                                    id="avg-cycle-days"
                                    type="number"
                                    min={21}
                                    max={45}
                                    required
                                    value={settingsForm.data.average_cycle_length}
                                    onChange={(e) => settingsForm.setData('average_cycle_length', Number(e.target.value))}
                                    className="w-full px-3 py-2 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-m text-m3-on-surface font-semibold"
                                />
                                <span className="text-[10px] text-m3-on-surface-variant">Typical: 21–35 days</span>
                            </div>
                        </div>

                        <label className="flex items-start gap-2.5 p-3 rounded-m3-lg bg-m3-surface border border-m3-outline-variant/70 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={settingsForm.data.is_first_year_menarche}
                                onChange={(e) => settingsForm.setData('is_first_year_menarche', e.target.checked)}
                                className="mt-0.5 rounded border-m3-outline text-m3-primary focus:ring-m3-primary"
                            />
                            <span className="text-m3-body-s text-m3-on-surface leading-snug">
                                <strong>First 1–2 years since starting periods</strong> — enables wider 21–45 day teen calibration.
                            </span>
                        </label>

                        <button
                            type="submit"
                            disabled={settingsForm.processing}
                            className="w-full min-h-11 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-[0.98] transition disabled:opacity-50"
                        >
                            {settingsForm.processing ? 'Saving...' : 'Save Cycle Settings'}
                        </button>
                    </form>
                )}

                {/* TAB 2: SMART MISSED / LATE CYCLE TRIAGE */}
                {tab === 'missed' && (
                    <div className="space-y-3">
                        <form onSubmit={handleSaveMissed} className="space-y-3">
                            {/* Delay Band Quick Pills */}
                            <div className="space-y-1.5">
                                <span className="block text-m3-label-m text-m3-on-surface">
                                    How many days late / missed?
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {DELAY_PRESETS.map((preset) => {
                                        const active =
                                            (preset.id === '1_3' && missedForm.data.days_late <= 3) ||
                                            (preset.id === '3_5' && missedForm.data.days_late > 3 && missedForm.data.days_late <= 5) ||
                                            (preset.id === '5_10' && missedForm.data.days_late > 5 && missedForm.data.days_late <= 10) ||
                                            (preset.id === '10_30' && missedForm.data.days_late > 10 && missedForm.data.days_late <= 30) ||
                                            (preset.id === '30_plus' && missedForm.data.days_late > 30);

                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => missedForm.setData('days_late', preset.days)}
                                                className={`px-3 py-1.5 text-m3-label-m transition-all duration-m3-short ${
                                                    active
                                                        ? 'rounded-full bg-m3-secondary-container text-m3-on-secondary-container'
                                                        : 'rounded-m3-sm border border-m3-outline text-m3-on-surface-variant'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="grid grid-cols-2 gap-2 pt-1">
                                    <div>
                                        <label htmlFor="missed-days-late" className="block text-[10.5px] font-semibold text-m3-on-surface-variant mb-0.5">
                                            Exact days late
                                        </label>
                                        <input
                                            id="missed-days-late"
                                            type="number"
                                            min={1}
                                            max={180}
                                            required
                                            value={missedForm.data.days_late}
                                            onChange={(e) => missedForm.setData('days_late', Number(e.target.value))}
                                            className="w-full px-3 py-1.5 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-m text-m3-on-surface font-bold"
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="missed-expected-date" className="block text-[10.5px] font-semibold text-m3-on-surface-variant mb-0.5">
                                            Expected date
                                        </label>
                                        <input
                                            id="missed-expected-date"
                                            type="date"
                                            required
                                            value={missedForm.data.expected_date}
                                            onChange={(e) => missedForm.setData('expected_date', e.target.value)}
                                            className="w-full px-3 py-1.5 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-m text-m3-on-surface"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Smart Cause Query */}
                            <div className="space-y-1.5">
                                <span className="block text-m3-label-m text-m3-on-surface">
                                    What might be affecting your cycle? (Select any)
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {CAUSE_OPTIONS.map((cause) => {
                                        const selected = (missedForm.data.possible_causes || []).includes(cause.id);
                                        return (
                                            <button
                                                key={cause.id}
                                                type="button"
                                                onClick={() => toggleCause(cause.id)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold transition ${
                                                    selected
                                                        ? 'rounded-full bg-m3-primary text-m3-on-primary'
                                                        : 'rounded-m3-sm bg-m3-surface border border-m3-outline-variant text-m3-on-surface-variant'
                                                }`}
                                            >
                                                {selected && <Check className="w-3 h-3 shrink-0" />}
                                                <span>{cause.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Live Smart Guidance Card */}
                            <div
                                className={`rounded-m3-lg-inc p-3 space-y-2 ${
                                    triage.severity === 'high'
                                        ? 'bg-m3-error-container text-m3-on-error-container'
                                        : triage.severity === 'moderate'
                                            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                                            : 'bg-m3-tertiary-container text-m3-on-tertiary-container'
                                }`}
                            >
                                <p className="text-m3-title-s leading-snug">{triage.headline}</p>
                                <p className="text-m3-body-s opacity-90 leading-snug">{triage.summary}</p>

                                {triage.causeHints.length > 0 && (
                                    <ul className="space-y-1 text-[11px] opacity-90 list-disc pl-4">
                                        {triage.causeHints.map((hint, idx) => (
                                            <li key={idx}>{hint}</li>
                                        ))}
                                    </ul>
                                )}

                                <div className="pt-1 border-t border-current/15 space-y-1">
                                    <span className="text-[10.5px] font-bold uppercase tracking-wider opacity-80 block">
                                        Suggested next steps
                                    </span>
                                    <ul className="space-y-1 text-[11px] list-disc pl-4">
                                        {triage.steps.map((s, idx) => (
                                            <li key={idx}>{s}</li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    <Link
                                        href="/luna"
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-m3-surface-container-lowest text-m3-primary text-[11px] font-bold"
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Ask Luna AI</span>
                                    </Link>
                                    {missedForm.data.days_late >= 5 && (
                                        <Link
                                            href="/support/map"
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-m3-surface-container-lowest text-m3-on-surface text-[11px] font-bold"
                                        >
                                            <MapPin className="w-3.5 h-3.5 text-m3-primary" />
                                            <span>Find Clinic / Hub</span>
                                        </Link>
                                    )}
                                </div>
                            </div>

                            <textarea
                                rows={2}
                                value={missedForm.data.notes}
                                onChange={(e) => missedForm.setData('notes', e.target.value)}
                                placeholder="Optional private note (encrypted)..."
                                className="w-full px-3 py-2 rounded-m3-md bg-m3-surface border border-m3-outline-variant text-m3-body-s text-m3-on-surface"
                            />

                            <button
                                type="submit"
                                disabled={missedForm.processing}
                                className="w-full min-h-10 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 transition disabled:opacity-50"
                            >
                                {missedForm.processing ? 'Saving...' : 'Save Missed Cycle Log'}
                            </button>
                        </form>

                        {/* Logged Missed Cycles History */}
                        {missedCycles.length > 0 && (
                            <div className="pt-2 border-t border-m3-outline-variant/60 space-y-1.5">
                                <span className="text-[10.5px] font-bold uppercase tracking-wider text-m3-on-surface-variant block">
                                    Recent Missed Cycle Logs ({missedCycles.length})
                                </span>
                                {missedCycles.map((mc) => (
                                    <div
                                        key={mc.id}
                                        className="p-2.5 rounded-m3-md bg-m3-surface border border-m3-outline-variant/60 flex items-start justify-between gap-2"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-m3-on-surface">
                                                {mc.days_late} day{mc.days_late === 1 ? '' : 's'} late · Expected {mc.expected_date}
                                            </p>
                                            {mc.guidance_summary && (
                                                <p className="text-[10.5px] text-m3-on-surface-variant leading-snug mt-0.5">
                                                    {mc.guidance_summary}
                                                </p>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('cycle.missed.destroy', mc.id), { preserveScroll: true })}
                                            className="p-1.5 rounded-lg text-m3-error hover:bg-m3-error-container/50 shrink-0"
                                            aria-label="Delete missed cycle log"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AppModal>
    );
}
