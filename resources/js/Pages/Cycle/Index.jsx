import React, { useState, useMemo, useEffect } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import DailyCheckInModal from '@/Components/DailyCheckInModal';
import DetailedCycleWheel from '@/Components/Cycle/DetailedCycleWheel';
import CycleManagementModal from '@/Components/Cycle/CycleManagementModal';
import { useTranslation } from '@/i18n/LanguageContext';
import { getQueuedCycleLogs, queueCycleLog, syncQueuedCycleLogs } from '@/utils/offlineCycleSync';
import {
    Calendar as CalendarIcon,
    Droplet,
    Plus,
    Check,
    ChevronLeft,
    ChevronRight,
    FileText,
    ShieldCheck,
    Settings,
    X,
    HeartPulse,
    Info,
    Sparkles,
    CalendarCheck,
    Lock,
    CircleDot,
    Moon,
    Flame,
    Heart,
    Smile,
    Activity,
    RotateCcw,
    WifiOff,
    RefreshCw
} from 'lucide-react';

export default function CycleIndex({
    profile,
    logs = [],
    prediction,
    missedCycles = [],
    availableSymptoms = [],
    availableMoods = []
}) {
    const { t } = useTranslation();

    // View Mode State: 'doughnut' (Cycle Wheel) vs 'calendar' (Full Calendar Grid)
    const [viewMode, setViewMode] = useState('doughnut');
    const [showManageModal, setShowManageModal] = useState(false);
    const [manageTab, setManageTab] = useState('settings');

    // Helper to safely extract YYYY-MM-DD from any date representation
    const extractYmd = (d) => {
        if (!d) return '';
        const str = String(d).trim();
        return str.split('T')[0].split(' ')[0];
    };

    // Helper to format dates cleanly (e.g. "Wed, 4 Nov 2026")
    const formatDisplayDate = (d) => {
        if (!d) return '';
        const cleanStr = extractYmd(d);
        if (cleanStr.includes('-')) {
            const parts = cleanStr.split('-');
            if (parts.length === 3) {
                const year = parseInt(parts[0], 10);
                const month = parseInt(parts[1], 10) - 1;
                const day = parseInt(parts[2], 10);
                const dateObj = new Date(year, month, day);
                if (!isNaN(dateObj.getTime())) {
                    return dateObj.toLocaleDateString('en-GB', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric'
                    });
                }
            }
        }
        const dateObj = new Date(cleanStr);
        if (isNaN(dateObj.getTime())) return cleanStr;
        return dateObj.toLocaleDateString('en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    const today = new Date();
    const todayLocal = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const todayYmd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const parseLocalYmd = (d) => {
        const ymd = extractYmd(d);
        const parts = ymd.split('-').map((n) => parseInt(n, 10));
        if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
            return new Date(parts[0], parts[1] - 1, parts[2]);
        }
        return null;
    };

    // Current viewed month state for calendar view
    const [currentYear, setCurrentYear] = useState(today.getFullYear());
    const [currentMonth, setCurrentMonth] = useState(today.getMonth()); // 0-indexed

    // Selected day for logging
    const [selectedDate, setSelectedDate] = useState(todayYmd);
    const [showLoggerModal, setShowLoggerModal] = useState(false);
    const [showExportModal, setShowExportModal] = useState(false);
    const [selectedPhaseTab, setSelectedPhaseTab] = useState(null);

    // Dynamic Cycle Calculations (local calendar dates, matching CycleTrackerService)
    const cycleLength = profile?.average_cycle_length || 28;
    const periodLength = profile?.average_period_length || 5;

    // Calculate current cycle day and countdown from last_period_start
    const { currentCycleDay, daysUntilNextPeriod } = useMemo(() => {
        const lastStart = parseLocalYmd(profile?.last_period_start);
        if (!lastStart) {
            return { currentCycleDay: 1, daysUntilNextPeriod: cycleLength };
        }
        const diffDays = Math.round((todayLocal.getTime() - lastStart.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays >= 0) {
            const day = (diffDays % cycleLength) + 1;
            const remaining = Math.max(1, cycleLength - (diffDays % cycleLength));
            return { currentCycleDay: day, daysUntilNextPeriod: remaining };
        }
        return { currentCycleDay: 1, daysUntilNextPeriod: Math.abs(diffDays) };
    }, [profile?.last_period_start, cycleLength, todayYmd]);

    // Biological Phase Ranges based on WHO & ACOG standards
    const ovPeakDay = Math.max(periodLength + 2, cycleLength - 14);
    const ovStartDay = Math.max(periodLength + 1, ovPeakDay - 2);
    const ovEndDay = Math.min(cycleLength - 2, ovPeakDay + 2);

    const phases = useMemo(() => [
        {
            id: 'menstrual',
            name: 'Period / Menstruation',
            shortName: 'Menstruation',
            range: `Days 1–${periodLength}`,
            startDay: 1,
            endDay: periodLength,
            color: '#A855F7', // Purple
            bgColor: 'bg-purple-50/80',
            borderColor: 'border-purple-200/80',
            textColor: 'text-purple-700',
            badgeBg: 'bg-purple-100 text-purple-800',
            conceptionRisk: 'Low pregnancy chance',
            icon: Droplet,
            hormones: 'Estrogen & progesterone at lowest baseline.',
            energy: 'Rest & inward reflection',
            wellnessTip: 'Stay hydrated, enjoy warm ginger or rooibos tea, and use warm compresses for cramp relief.',
        },
        {
            id: 'follicular',
            name: 'Follicular Phase',
            shortName: 'Follicular phase',
            range: `Days ${periodLength + 1}–${ovStartDay - 1}`,
            startDay: periodLength + 1,
            endDay: ovStartDay - 1,
            color: '#38BDF8', // Sky / Cyan
            bgColor: 'bg-sky-50/80',
            borderColor: 'border-sky-200/80',
            textColor: 'text-sky-700',
            badgeBg: 'bg-sky-100 text-sky-800',
            conceptionRisk: 'Moderate pregnancy chance',
            icon: Sparkles,
            hormones: 'FSH stimulating follicles, estrogen steadily rising.',
            energy: 'Surging energy, elevated mood & focus',
            wellnessTip: 'Great time for challenging work, dynamic workouts, and nutrient-dense fresh greens.',
        },
        {
            id: 'ovulation',
            name: 'Fertile Window & Ovulation',
            shortName: 'Ovulation',
            range: `Days ${ovStartDay}–${ovEndDay} (Peak Day ${ovPeakDay})`,
            startDay: ovStartDay,
            endDay: ovEndDay,
            color: '#818CF8', // Periwinkle Indigo
            bgColor: 'bg-indigo-50/80',
            borderColor: 'border-indigo-200/80',
            textColor: 'text-indigo-700',
            badgeBg: 'bg-indigo-100 text-indigo-800',
            conceptionRisk: 'Peak pregnancy chance',
            icon: HeartPulse,
            hormones: 'Luteinizing hormone (LH) surge releases mature egg.',
            energy: 'Peak confidence, stamina & social drive',
            wellnessTip: 'Stay fueled with healthy fats (avocado, nuts) and track any mild lower abdominal twinges.',
        },
        {
            id: 'luteal',
            name: 'Luteal Phase',
            shortName: 'Luteal phase',
            range: `Days ${ovEndDay + 1}–${cycleLength}`,
            startDay: ovEndDay + 1,
            endDay: cycleLength,
            color: '#FB7185', // Coral Rose
            bgColor: 'bg-rose-50/80',
            borderColor: 'border-rose-200/80',
            textColor: 'text-rose-700',
            badgeBg: 'bg-rose-100 text-rose-800',
            conceptionRisk: 'Low pregnancy chance',
            icon: Moon,
            hormones: 'Progesterone peaks to nurture uterine lining.',
            energy: 'Calm & grounding; mild pre-menstrual sensitivity',
            wellnessTip: 'Prioritize magnesium-rich snacks (dark chocolate, pumpkin seeds) and 8 hours of restorative sleep.',
        }
    ], [periodLength, ovStartDay, ovPeakDay, ovEndDay, cycleLength]);

    // Active phase today
    const currentPhase = useMemo(() => {
        return phases.find(p => currentCycleDay >= p.startDay && currentCycleDay <= p.endDay) || phases[0];
    }, [phases, currentCycleDay]);

    // Polar to Cartesian coordinate converter for SVG circle
    const polarToCartesian = (centerX, centerY, radius, angleInDegrees) => {
        const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
        return {
            x: Number((centerX + radius * Math.cos(angleInRadians)).toFixed(2)),
            y: Number((centerY + radius * Math.sin(angleInRadians)).toFixed(2)),
        };
    };

    // Generates smooth SVG arc paths with exact angles
    const describeArc = (x, y, radius, startAngle, endAngle) => {
        let diff = endAngle - startAngle;
        if (diff < 0) diff += 360;
        if (diff >= 360) diff = 359.99;
        const start = polarToCartesian(x, y, radius, startAngle);
        const end = polarToCartesian(x, y, radius, startAngle + diff);
        const largeArcFlag = diff > 180 ? 1 : 0;
        const sweepFlag = 1; // Clockwise
        return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} ${sweepFlag} ${end.x} ${end.y}`;
    };

    // Calculate arc segments for the doughnut wheel
    const doughnutSegments = useMemo(() => {
        const cx = 130;
        const cy = 130;
        const radius = 94;
        const strokeWidth = 16;
        const gapDegrees = 3.5; // Gap between phase arcs

        return phases.map((phase) => {
            const startFraction = (phase.startDay - 1) / cycleLength;
            const endFraction = phase.endDay / cycleLength;

            const rawStartAngle = startFraction * 360;
            const rawEndAngle = endFraction * 360;

            const startAngle = rawStartAngle + gapDegrees / 2;
            const endAngle = rawEndAngle - gapDegrees / 2;

            const path = describeArc(cx, cy, radius, startAngle, endAngle);
            const isCurrent = currentPhase.id === phase.id;

            return {
                ...phase,
                path,
                startAngle,
                endAngle,
                isCurrent,
                strokeWidth,
            };
        });
    }, [phases, cycleLength, currentPhase]);

    // Position of today's pin on the ring
    const todayPointer = useMemo(() => {
        const cx = 130;
        const cy = 130;
        const radius = 94;
        const fraction = (currentCycleDay - 0.5) / cycleLength;
        const angle = fraction * 360;
        return polarToCartesian(cx, cy, radius, angle);
    }, [currentCycleDay, cycleLength]);

    // Position of ovulation peak sparkle on the ring
    const peakPointer = useMemo(() => {
        const cx = 130;
        const cy = 130;
        const radius = 94;
        const fraction = (ovPeakDay - 0.5) / cycleLength;
        const angle = fraction * 360;
        return polarToCartesian(cx, cy, radius, angle);
    }, [ovPeakDay, cycleLength]);

    // Find existing log for selected date
    const selectedLog = logs.find(l => extractYmd(l.logged_date) === selectedDate);

    // Form for logging
    const { data, setData, post, processing } = useForm({
        logged_date: selectedDate,
        flow_intensity: selectedLog ? selectedLog.flow_intensity : 'none',
        symptoms: selectedLog && selectedLog.symptoms ? selectedLog.symptoms : [],
        moods: selectedLog && selectedLog.moods ? selectedLog.moods : [],
        pad_changes_count: selectedLog ? selectedLog.pad_changes_count : 0,
        private_notes: selectedLog ? (selectedLog.private_notes || '') : '',
    });

    const openLoggerForDate = (dateString) => {
        const normalized = extractYmd(dateString);
        router.visit(route('cycle.checkin', { date: normalized }));
    };

    const { auth } = usePage().props;
    const isTier1 = Boolean(auth?.tierPolicy?.is_tier_1);
    const canExportCycleData = auth?.tierPolicy?.can_export_cycle_data ?? true;
    const canViewFertility = auth?.tierPolicy?.can_view_fertility_analytics ?? true;

    // Offline-first cycle sync state
    const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [queuedCount, setQueuedCount] = useState(() => (typeof window !== 'undefined' ? getQueuedCycleLogs().length : 0));
    const [syncing, setSyncing] = useState(false);
    const [syncMessage, setSyncMessage] = useState('');

    const handleSyncNow = async () => {
        if (syncing || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
        setSyncing(true);
        const result = await syncQueuedCycleLogs(route('cycle.log.store'));
        setQueuedCount(result.remaining);
        setSyncing(false);
        if (result.synced > 0) {
            setSyncMessage(`Synced ${result.synced} offline log${result.synced > 1 ? 's' : ''} to cloud.`);
            router.reload({ only: ['profile', 'logs', 'prediction'] });
        }
    };

    useEffect(() => {
        const onOnline = () => {
            setIsOnline(true);
            handleSyncNow();
        };
        const onOffline = () => setIsOnline(false);

        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);

        if (navigator.onLine && getQueuedCycleLogs().length > 0) {
            handleSyncNow();
        }

        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
        };
    }, []);

    const handleSaveLog = (e) => {
        e.preventDefault();
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            const updated = queueCycleLog(data);
            setQueuedCount(updated.length);
            setSyncMessage('Saved offline. Will auto-sync when connected.');
            setShowLoggerModal(false);
            return;
        }
        post(route('cycle.log.store'), {
            onSuccess: () => setShowLoggerModal(false),
            onError: () => {
                if (typeof navigator !== 'undefined' && !navigator.onLine) {
                    const updated = queueCycleLog(data);
                    setQueuedCount(updated.length);
                    setSyncMessage('Saved offline. Will auto-sync when connected.');
                    setShowLoggerModal(false);
                }
            },
        });
    };

    const toggleSymptom = (sym) => {
        if (data.symptoms.includes(sym)) {
            setData('symptoms', data.symptoms.filter(s => s !== sym));
        } else {
            setData('symptoms', [...data.symptoms, sym]);
        }
    };

    const toggleMood = (mood) => {
        if (data.moods.includes(mood)) {
            setData('moods', data.moods.filter(m => m !== mood));
        } else {
            setData('moods', [...data.moods, mood]);
        }
    };

    // Calendar navigation
    const prevMonth = () => {
        if (currentMonth === 0) {
            setCurrentMonth(11);
            setCurrentYear(currentYear - 1);
        } else {
            setCurrentMonth(currentMonth - 1);
        }
    };

    const nextMonth = () => {
        if (currentMonth === 11) {
            setCurrentMonth(0);
            setCurrentYear(currentYear + 1);
        } else {
            setCurrentMonth(currentMonth + 1);
        }
    };

    const jumpToToday = () => {
        setCurrentYear(today.getFullYear());
        setCurrentMonth(today.getMonth());
        setSelectedDate(todayYmd);
    };

    // Month calculations
    const monthNames = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay(); // 0 is Sun

    // Log map for fast lookup
    const logsMap = useMemo(() => {
        const map = {};
        logs.forEach(l => {
            const ymd = extractYmd(l.logged_date);
            if (ymd) map[ymd] = l;
        });
        return map;
    }, [logs]);

    // Prediction window dates
    const predictedStart = prediction ? new Date(prediction.predicted_start_date) : null;
    const predictedEnd = prediction ? new Date(prediction.predicted_end_date) : null;
    const ovStart = prediction?.ovulation_window?.start ? new Date(prediction.ovulation_window.start) : null;
    const ovEnd = prediction?.ovulation_window?.end ? new Date(prediction.ovulation_window.end) : null;

    const calendarDays = useMemo(() => {
        const days = [];
        const anchorStart = parseLocalYmd(profile?.last_period_start);

        for (let i = 0; i < firstDayIndex; i++) {
            days.push(null);
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const monthStr = String(currentMonth + 1).padStart(2, '0');
            const dayStr = String(d).padStart(2, '0');
            const fullDateStr = `${currentYear}-${monthStr}-${dayStr}`;
            const dayDate = new Date(currentYear, currentMonth, d);

            const log = logsMap[fullDateStr];
            const isLoggedPeriod = Boolean(log && log.flow_intensity && log.flow_intensity !== 'none');

            let cycleDayForDate = null;
            let phaseKey = null;
            if (anchorStart) {
                const diff = Math.round((dayDate.getTime() - anchorStart.getTime()) / (1000 * 60 * 60 * 24));
                const mod = ((diff % cycleLength) + cycleLength) % cycleLength;
                cycleDayForDate = mod + 1;

                if (cycleDayForDate <= periodLength) {
                    phaseKey = 'menstrual';
                } else if (cycleDayForDate >= ovStartDay && cycleDayForDate <= ovEndDay) {
                    phaseKey = 'ovulation';
                } else if (cycleDayForDate > ovEndDay) {
                    phaseKey = 'luteal';
                } else {
                    phaseKey = 'follicular';
                }
            }

            if (isLoggedPeriod) {
                phaseKey = 'menstrual';
            }

            const isToday = fullDateStr === todayYmd;
            const isSelected = fullDateStr === selectedDate;
            const isOvulationPeak = cycleDayForDate !== null && cycleDayForDate === ovPeakDay;

            days.push({
                dayNum: d,
                dateString: fullDateStr,
                log,
                isLoggedPeriod,
                phaseKey,
                cycleDayForDate,
                isOvulationPeak,
                isToday,
                isSelected,
            });
        }
        return days;
    }, [currentYear, currentMonth, daysInMonth, firstDayIndex, logsMap, profile?.last_period_start, cycleLength, periodLength, ovStartDay, ovPeakDay, ovEndDay, todayYmd, selectedDate]);

    return (
        <MobileAppLayout
            title={t('cycle_title', 'Cycle Tracker')}
            actionButton={
                canExportCycleData ? (
                    <button
                        onClick={() => setShowExportModal(true)}
                        className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/50 flex items-center justify-center transition active:scale-90"
                        title={t('cycle_summary_btn', 'Healthcare Summary')}
                        aria-label="Export Summary"
                    >
                        <FileText className="w-4 h-4 text-rose-600" />
                    </button>
                ) : null
            }
        >
            <Head title="Cycle Tracker & Calendar - Mwezi" />

            <div className="space-y-3.5 pb-6">

                {/* OFFLINE SYNC STATUS BANNER */}
                {(!isOnline || queuedCount > 0 || syncMessage) && (
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 text-xs text-rose-900">
                            <WifiOff className="w-4 h-4 text-[#BE123C] shrink-0" />
                            <span className="font-medium">
                                {!isOnline
                                    ? `Offline mode • ${queuedCount} log${queuedCount === 1 ? '' : 's'} queued locally`
                                    : queuedCount > 0
                                        ? `${queuedCount} offline log${queuedCount === 1 ? '' : 's'} ready to sync`
                                        : syncMessage}
                            </span>
                        </div>
                        {isOnline && queuedCount > 0 && (
                            <button
                                type="button"
                                onClick={handleSyncNow}
                                disabled={syncing}
                                className="px-2.5 py-1 bg-[#BE123C] hover:bg-rose-800 text-white rounded-xl text-[11px] font-bold flex items-center space-x-1 transition disabled:opacity-50"
                            >
                                <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
                                <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
                            </button>
                        )}
                    </div>
                )}

                {/* 0.5 VISIBLE CURRENT PHASE BANNER */}
                {(() => {
                    const phaseAccentMap = {
                        menstrual: { dot: '#4D9A8F', bg: 'bg-[#4D9A8F]/15 border-[#4D9A8F]/40 text-[#1F564F]', badge: 'bg-[#3A8479] text-white' },
                        follicular: { dot: '#E871B5', bg: 'bg-[#E871B5]/15 border-[#E871B5]/40 text-[#7A2255]', badge: 'bg-[#D94A9B] text-white' },
                        ovulation: { dot: '#3B9BB8', bg: 'bg-[#3B9BB8]/15 border-[#3B9BB8]/40 text-[#165163]', badge: 'bg-[#24829E] text-white' },
                        luteal: { dot: '#F29938', bg: 'bg-[#F29938]/15 border-[#F29938]/40 text-[#7C4308]', badge: 'bg-[#E07F18] text-white' },
                    };
                    const accent = phaseAccentMap[currentPhase.id] || phaseAccentMap.follicular;
                    return (
                        <div className={`rounded-m3-xl p-3.5 border flex items-center justify-between gap-3 ${accent.bg}`}>
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                    className="w-3.5 h-3.5 rounded-full shrink-0 ring-4 ring-white/60"
                                    style={{ backgroundColor: accent.dot }}
                                />
                                <div className="min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-75 block">
                                        Current Phase
                                    </span>
                                    <p className="text-sm font-extrabold leading-tight">
                                        {currentPhase.name}
                                    </p>
                                </div>
                            </div>
                            <div className="text-right shrink-0">
                                <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${accent.badge}`}>
                                    Day {currentCycleDay} / {cycleLength}
                                </span>
                                <span className="block text-[10px] font-semibold opacity-80 mt-0.5">
                                    Next in {daysUntilNextPeriod}d
                                </span>
                            </div>
                        </div>
                    );
                })()}

                {/* 1. UNIFIED CYCLE SUMMARY BAR */}
                <div className="bg-white/75 backdrop-blur-xl rounded-3xl p-3.5 shadow-xs border border-white/90 grid grid-cols-3 divide-x divide-purple-100/80">
                    <div className="px-2 text-center flex flex-col items-center justify-between">
                        <span className="text-[10px] font-semibold text-[#7A6F8A] tracking-wide">
                            Avg Cycle
                        </span>
                        <span className="font-extrabold text-base text-[#2D2638] my-1 tracking-tight">
                            {cycleLength} days
                        </span>
                        <span className={`inline-block text-[9.5px] font-semibold px-2 py-0.5 rounded-full max-w-full leading-tight ${
                            profile?.is_first_year_menarche
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-emerald-50 text-emerald-700'
                        }`}>
                            {profile?.is_first_year_menarche ? 'Calibrating' : 'Regular'}
                        </span>
                    </div>

                    <div className="px-2 text-center flex flex-col items-center justify-between">
                        <span className="text-[10px] font-semibold text-[#7A6F8A] tracking-wide">
                            Period
                        </span>
                        <span className="font-extrabold text-base text-rose-500 my-1 tracking-tight">
                            {periodLength} days
                        </span>
                        <span className="inline-block text-[9.5px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 max-w-full leading-tight">
                            Expected
                        </span>
                    </div>

                    <div className="px-2 text-center flex flex-col items-center justify-between">
                        <span className="text-[10px] font-semibold text-[#7A6F8A] tracking-wide">
                            Today
                        </span>
                        <div className="my-1 flex items-baseline justify-center">
                            <span className="font-extrabold text-base text-purple-600 tracking-tight">
                                Day {currentCycleDay}
                            </span>
                            <span className="text-[10px] text-[#8A7F99] font-medium ml-0.5">/{cycleLength}</span>
                        </div>
                        <span className="inline-block text-[9.5px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 max-w-full capitalize leading-tight">
                            {currentPhase.shortName}
                        </span>
                    </div>
                </div>

                {/* Teen Menarche Calibration Notice (if active) */}
                {profile?.is_first_year_menarche && (
                    <div className="bg-amber-50/85 border border-amber-200/80 rounded-2xl p-3 flex items-start space-x-2 text-xs text-amber-900 shadow-2xs">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <span className="font-bold block text-amber-950 text-[11px]">Teen Calibration Active (21–45 Days)</span>
                            <span className="text-[10px] text-amber-800 leading-relaxed block mt-0.5">
                                For adolescents in the first 1–2 years, fluctuating intervals are healthy and natural.
                            </span>
                        </div>
                    </div>
                )}

                {/* 1.5 COMPACT CYCLE MANAGEMENT ACTIONS (Day 1 / Max Period Days / Log Missed Cycle) */}
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setManageTab('settings');
                            setShowManageModal(true);
                        }}
                        className="min-h-10 px-3 rounded-full bg-m3-primary-container text-m3-on-primary-container text-m3-label-m flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                    >
                        <Settings className="w-3.5 h-3.5 shrink-0" />
                        <span>Manage Cycle</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setManageTab('missed');
                            setShowManageModal(true);
                        }}
                        className="min-h-10 px-3 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-m3-label-m flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                    >
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>Missed / Late Cycle</span>
                    </button>
                </div>

                {/* 2. MINIMAL LAVENDER SEGMENTED VIEW SWITCHER (Stats | Timeline | Calendar) */}
                <div className="bg-white/65 backdrop-blur-xl p-1 rounded-2xl flex items-center border border-white/90 shadow-2xs">
                    <button
                        type="button"
                        onClick={() => setViewMode('doughnut')}
                        className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 ${viewMode === 'doughnut'
                            ? 'bg-[#9B5DE5] text-white shadow-xs'
                            : 'text-[#5E546B] hover:text-[#2D2638]'
                            }`}
                    >
                        <CircleDot className="w-3.5 h-3.5" />
                        <span>Stats</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('timeline')}
                        className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 ${viewMode === 'timeline'
                            ? 'bg-[#9B5DE5] text-white shadow-xs'
                            : 'text-[#5E546B] hover:text-[#2D2638]'
                            }`}
                    >
                        <Activity className="w-3.5 h-3.5" />
                        <span>Timeline</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('calendar')}
                        className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 ${viewMode === 'calendar'
                            ? 'bg-[#9B5DE5] text-white shadow-xs'
                            : 'text-[#5E546B] hover:text-[#2D2638]'
                            }`}
                    >
                        <CalendarIcon className="w-3.5 h-3.5" />
                        <span>Calendar</span>
                    </button>
                </div>

                {/* 3. VIEW 1: STATS / CYCLE ANALYSIS VIEW */}
                {viewMode === 'doughnut' && (
                    <div className="space-y-3.5 animate-fadeIn">
                        {/* Purple Cycle Analysis Banner */}
                        <div className="bg-m3-primary-container text-m3-on-primary-container rounded-2xl p-4">
                            <div className="space-y-1 text-xs">
                                <p className="font-semibold">
                                    Next cycle in : <span className="font-extrabold">{daysUntilNextPeriod} Days</span>
                                </p>
                                <p className="text-m3-on-primary-container/80 text-[11px]">
                                    Cycle rhythm : {cycleLength} days • Period : {periodLength} days
                                </p>
                                <p className="text-m3-on-primary-container/80 text-[11px] font-medium">
                                    You&apos;re currently in : <span className="font-bold">{currentPhase.name}</span>
                                </p>
                            </div>
                        </div>

                        {/* Detailed Numbered Menstrual Cycle Wheel + Flow & Cervical Fluid Color Guide */}
                        <DetailedCycleWheel
                            cycleLength={cycleLength}
                            periodLength={periodLength}
                            currentCycleDay={currentCycleDay}
                            daysUntilNextPeriod={daysUntilNextPeriod}
                            selectedPhaseId={selectedPhaseTab}
                            onSelectPhase={setSelectedPhaseTab}
                        />

                        {/* Quick Log Button for Today */}
                        <button
                            type="button"
                            onClick={() => openLoggerForDate(todayYmd)}
                            className="w-full py-3.5 bg-[#9B5DE5] hover:bg-[#8B4CD6] active:scale-98 text-white font-bold rounded-full text-xs shadow-md shadow-purple-300/40 transition flex items-center justify-center space-x-2"
                        >
                            <Plus className="w-4 h-4" />
                            <span>
                                {logsMap[todayYmd]
                                    ? `Update Symptoms for Today (Day ${currentCycleDay})`
                                    : `Log Symptoms for Today (Day ${currentCycleDay})`}
                            </span>
                        </button>

                        {/* Phase Physiological Insights Card */}
                        {(() => {
                            const activePhaseData = phases.find(p => p.id === (selectedPhaseTab || currentPhase.id)) || currentPhase;
                            const IconComponent = activePhaseData.icon;

                            return (
                                <div className={`rounded-3xl p-4 shadow-2xs border ${activePhaseData.bgColor} ${activePhaseData.borderColor} transition-all`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center space-x-2">
                                            <div className="w-7 h-7 rounded-xl bg-white shadow-2xs flex items-center justify-center text-slate-800">
                                                <IconComponent className="w-3.5 h-3.5" style={{ color: activePhaseData.color }} />
                                            </div>
                                            <div>
                                                <h3 className="font-extrabold text-xs text-slate-900 leading-tight">
                                                    {activePhaseData.name}
                                                </h3>
                                                <span className="text-[10px] text-slate-500 font-semibold">
                                                    {activePhaseData.range}
                                                </span>
                                            </div>
                                        </div>
                                        {activePhaseData.id === currentPhase.id && (
                                            <span className="text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-white text-rose-700 shadow-2xs border border-rose-200/60">
                                                Active Now
                                            </span>
                                        )}
                                    </div>

                                    <div className="space-y-1.5 text-xs text-slate-700 mt-2.5">
                                        <div className="bg-white/80 rounded-2xl p-2.5 border border-white/60">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                Hormonal Rhythm
                                            </span>
                                            <p className="text-[11px] text-slate-700 font-medium mt-0.5">
                                                {activePhaseData.hormones}
                                            </p>
                                        </div>

                                        <div className="bg-white/80 rounded-2xl p-2.5 border border-white/60">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                                Daily Self-Care Tip
                                            </span>
                                            <p className="text-[11px] text-slate-700 font-medium mt-0.5">
                                                {activePhaseData.wellnessTip}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </div>
                )}

                {/* 4. VIEW 2: TIMELINE VIEW */}
                {viewMode === 'timeline' && (
                    <div className="space-y-3 animate-fadeIn">
                        <div className="flex items-center justify-between px-1">
                            <div>
                                <h2 className="text-sm font-bold text-[#2D2638]">Cycle Timeline</h2>
                                <p className="text-[11px] text-[#6E637C]">
                                    {logs.length} {logs.length === 1 ? 'entry' : 'entries'} recorded
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => openLoggerForDate(todayYmd)}
                                className="px-3.5 py-1.5 rounded-full bg-[#9B5DE5] hover:bg-[#8B4CD6] text-white text-xs font-bold flex items-center space-x-1 shadow-xs transition active:scale-95"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Log</span>
                            </button>
                        </div>

                        {logs.length === 0 ? (
                            <div className="bg-white/75 backdrop-blur-xl rounded-3xl p-6 border border-white/90 text-center space-y-2.5">
                                <div className="w-12 h-12 rounded-full bg-purple-100/80 text-purple-600 flex items-center justify-center mx-auto">
                                    <Droplet className="w-5 h-5" />
                                </div>
                                <h3 className="text-sm font-bold text-[#2D2638]">No logs recorded yet</h3>
                                <p className="text-xs text-[#6E637C] max-w-[240px] mx-auto">
                                    Start logging your daily flow, mood, and symptoms to build your personal timeline.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => openLoggerForDate(todayYmd)}
                                    className="px-4 py-2 rounded-full bg-[#9B5DE5] hover:bg-[#8B4CD6] text-white text-xs font-bold transition"
                                >
                                    + Add Today&apos;s Log
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {logs.map((entry) => {
                                    const ymd = extractYmd(entry.logged_date);
                                    const dObj = ymd ? new Date(`${ymd}T00:00:00`) : new Date();
                                    const dayNum = String(dObj.getDate()).padStart(2, '0');
                                    const weekday = dObj.toLocaleDateString('en-GB', { weekday: 'short' });
                                    const monthShort = dObj.toLocaleDateString('en-GB', { month: 'short' });
                                    const symptomsList = Array.isArray(entry.symptoms) ? entry.symptoms : [];
                                    const moodsList = Array.isArray(entry.moods) ? entry.moods : [];

                                    return (
                                        <div
                                            key={entry.id || ymd}
                                            className="bg-white/75 backdrop-blur-xl rounded-3xl p-4 border border-white/90 shadow-2xs flex items-start space-x-3.5"
                                        >
                                            {/* Left Date Column */}
                                            <div className="flex flex-col items-center shrink-0 space-y-2">
                                                <div className="w-11 h-11 rounded-full bg-purple-100/90 border border-white flex flex-col items-center justify-center text-[#2D2638]">
                                                    <span className="text-xs font-extrabold leading-none">{dayNum}</span>
                                                    <span className="text-[9px] font-semibold text-purple-700 leading-none mt-0.5">{weekday}</span>
                                                </div>
                                                <span className="text-[9px] font-semibold text-[#7A6F8A]">{monthShort}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => openLoggerForDate(ymd)}
                                                    className="px-2.5 py-1 rounded-full bg-[#9B5DE5] hover:bg-[#8B4CD6] text-white text-[10px] font-bold transition"
                                                >
                                                    Edit
                                                </button>
                                            </div>

                                            {/* Right Details Rows */}
                                            <div className="flex-1 min-w-0 divide-y divide-purple-100/60 text-xs">
                                                <div className="pb-2 flex items-center justify-between">
                                                    <span className="text-[#6E637C] font-medium">Flow</span>
                                                    <span className="inline-flex items-center space-x-1.5 font-bold text-[#2D2638] capitalize">
                                                        <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                                                            <Droplet className="w-3 h-3" />
                                                        </span>
                                                        <span>{entry.flow_intensity || 'None'}</span>
                                                    </span>
                                                </div>

                                                <div className="py-2 flex items-start justify-between gap-2">
                                                    <span className="text-[#6E637C] font-medium shrink-0">Mood</span>
                                                    <span className="text-right font-semibold text-[#2D2638] leading-snug">
                                                        {moodsList.length > 0 ? moodsList.join(', ') : '—'}
                                                    </span>
                                                </div>

                                                <div className="py-2 flex items-center justify-between">
                                                    <span className="text-[#6E637C] font-medium">Pain / Cramps</span>
                                                    <span className="font-semibold text-[#2D2638]">
                                                        {entry.pain_level !== null && entry.pain_level !== undefined ? `${entry.pain_level}/10` : '0/10'}
                                                    </span>
                                                </div>

                                                <div className="pt-2 flex items-start justify-between gap-2">
                                                    <span className="text-[#6E637C] font-medium shrink-0">Symptoms</span>
                                                    <span className="text-right font-medium text-[#5E546B] leading-snug">
                                                        {symptomsList.length > 0 ? symptomsList.join(', ') : 'None logged'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* 5. VIEW 3: FULL CALENDAR VIEW */}
                {viewMode === 'calendar' && (
                    <div className="space-y-3.5 animate-fadeIn">
                        {/* Month Calendar Card */}
                        <div className="bg-white/75 backdrop-blur-xl rounded-3xl p-4 shadow-xs border border-white/90">

                            {/* Month Header with Navigation Controls */}
                            <div className="flex items-center justify-between mb-3.5 pb-2.5 border-b border-slate-100">
                                <div>
                                    <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                                        {monthNames[currentMonth]} {currentYear}
                                    </h2>
                                    <p className="text-[10px] text-slate-400 font-medium">Tap any date to view or record symptoms</p>
                                </div>

                                <div className="flex items-center space-x-1.5">
                                    <button
                                        type="button"
                                        onClick={jumpToToday}
                                        className="text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 px-2 py-1 rounded-xl transition active:scale-95"
                                        title="Jump to Today"
                                    >
                                        Today
                                    </button>
                                    <div className="flex items-center space-x-0.5 bg-slate-50 p-0.5 rounded-xl border border-slate-200/60">
                                        <button
                                            type="button"
                                            onClick={prevMonth}
                                            className="p-1 rounded-lg hover:bg-white text-slate-600 active:scale-90 transition shadow-2xs"
                                            aria-label="Previous month"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={nextMonth}
                                            className="p-1 rounded-lg hover:bg-white text-slate-600 active:scale-90 transition shadow-2xs"
                                            aria-label="Next month"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Weekday Labels */}
                            <div className="grid grid-cols-7 gap-1 text-center mb-2">
                                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, idx) => (
                                    <span key={idx} className="text-[10px] font-bold text-slate-400 uppercase">
                                        {w}
                                    </span>
                                ))}
                            </div>

                            {/* Day Grid */}
                            <div className="grid grid-cols-7 gap-1.5">
                                {calendarDays.map((item, idx) => {
                                    if (!item) {
                                        return <div key={idx} className="h-10" />;
                                    }

                                    let bgClass = "bg-slate-50/70 text-slate-700 hover:bg-rose-50/50 hover:text-rose-700 border border-transparent";
                                    let ringClass = "";

                                    const phaseStyles = {
                                        menstrual: {
                                            soft: 'bg-[#4D9A8F]/20 text-[#1F564F] border-[#4D9A8F]/45 font-bold',
                                            vivid: 'bg-[#3A8479] text-white border-[#245952] font-extrabold shadow-sm',
                                        },
                                        follicular: {
                                            soft: 'bg-[#E871B5]/18 text-[#7A2255] border-[#E871B5]/40 font-semibold',
                                            vivid: 'bg-[#D94A9B] text-white border-[#9E286B] font-extrabold shadow-sm',
                                        },
                                        ovulation: {
                                            soft: 'bg-[#3B9BB8]/20 text-[#165163] border-[#3B9BB8]/45 font-bold',
                                            vivid: 'bg-[#24829E] text-white border-[#145569] font-extrabold shadow-sm',
                                        },
                                        luteal: {
                                            soft: 'bg-[#F29938]/20 text-[#7C4308] border-[#F29938]/45 font-semibold',
                                            vivid: 'bg-[#E07F18] text-white border-[#9C5409] font-extrabold shadow-sm',
                                        },
                                    };

                                    const effectivePhase =
                                        item.phaseKey === 'ovulation' && !canViewFertility
                                            ? 'follicular'
                                            : item.phaseKey;

                                    if (effectivePhase && phaseStyles[effectivePhase]) {
                                        bgClass = item.isToday
                                            ? phaseStyles[effectivePhase].vivid
                                            : phaseStyles[effectivePhase].soft;
                                    }

                                    if (item.isToday) {
                                        ringClass = 'ring-2 ring-[#241C2E] ring-offset-1 scale-[1.04] z-10';
                                    } else if (item.isSelected) {
                                        ringClass = 'ring-2 ring-m3-primary ring-offset-1 z-10 font-black';
                                    }

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setSelectedDate(item.dateString)}
                                            className={`h-11 rounded-2xl flex flex-col items-center justify-center text-xs relative transition active:scale-90 border ${bgClass} ${ringClass}`}
                                        >
                                            {canViewFertility && item.isOvulationPeak && (
                                                <Heart
                                                    aria-label="Ovulation day"
                                                    className={`w-2.5 h-2.5 absolute top-1 right-1 ${
                                                        item.isToday
                                                            ? 'text-white fill-white'
                                                            : 'text-[#E11D48] fill-[#E11D48]'
                                                    }`}
                                                />
                                            )}
                                            <span className="text-xs leading-none">{item.dayNum}</span>

                                            {/* Micro-indicators for logged flow / symptoms / moods */}
                                            <div className="flex items-center space-x-0.5 absolute bottom-1">
                                                {item.isLoggedPeriod && (
                                                    <span className={`w-1.5 h-1.5 rounded-full ${item.isToday ? 'bg-white' : 'bg-[#245952]'}`} />
                                                )}
                                                {item.log?.symptoms?.length > 0 && (
                                                    <span className={`w-1.5 h-1.5 rounded-full ${item.isToday ? 'bg-white/90' : 'bg-rose-500'}`} />
                                                )}
                                                {item.log?.moods?.length > 0 && (
                                                    <span className={`w-1.5 h-1.5 rounded-full ${item.isToday ? 'bg-white/75' : 'bg-purple-500'}`} />
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 4-Phase Calendar Color Legend */}
                            <div className="mt-3.5 pt-3 border-t border-m3-outline-variant/60 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[10.5px] font-semibold text-m3-on-surface-variant">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#4D9A8F]" />
                                    <span>Period</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#E871B5]" />
                                    <span>Follicular</span>
                                </span>
                                {canViewFertility && (
                                    <>
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="w-2.5 h-2.5 rounded-full bg-[#3B9BB8]" />
                                            <span>Ovulation</span>
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Heart className="w-2.5 h-2.5 text-[#E11D48] fill-[#E11D48]" />
                                            <span>Peak Day</span>
                                        </span>
                                    </>
                                )}
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#F29938]" />
                                    <span>Luteal</span>
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-m3-on-surface">
                                    <span className="w-2.5 h-2.5 rounded-full bg-[#241C2E]" />
                                    <span>Today (Vivid)</span>
                                </span>
                            </div>
                        </div>

                        {/* Selected Day Detail Card & Quick Action */}
                        <div className="bg-white rounded-3xl p-4 shadow-xs border border-rose-150/80 space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                        Selected Date
                                    </span>
                                    <h3 className="font-extrabold text-sm text-slate-900 leading-tight">
                                        {formatDisplayDate(selectedDate)}
                                    </h3>
                                </div>

                                {selectedLog ? (
                                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/50 flex items-center space-x-1">
                                        <Check className="w-3 h-3" />
                                        <span>Logged</span>
                                    </span>
                                ) : (
                                    <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-2.5 py-1 rounded-full">
                                        No entry recorded
                                    </span>
                                )}
                            </div>

                            {/* Recorded Day Highlights (if any) */}
                            {selectedLog && (
                                <div className="space-y-2 text-xs">
                                    <div className="flex flex-wrap gap-1.5">
                                        {selectedLog.flow_intensity && selectedLog.flow_intensity !== 'none' && (
                                            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold capitalize text-[10px]">
                                                Flow: {selectedLog.flow_intensity}
                                            </span>
                                        )}
                                        {selectedLog.pad_changes_count > 0 && (
                                            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold text-[10px]">
                                                {selectedLog.pad_changes_count} pads changed
                                            </span>
                                        )}
                                        {selectedLog.symptoms?.map((s) => (
                                            <span key={s} className="px-2.5 py-1 rounded-full bg-pink-50 text-pink-700 font-medium text-[10px] border border-pink-200/50">
                                                {s}
                                            </span>
                                        ))}
                                        {selectedLog.moods?.map((m) => (
                                            <span key={m} className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 font-medium text-[10px] border border-purple-200/50">
                                                {m}
                                            </span>
                                        ))}
                                    </div>

                                    {selectedLog.private_notes && (
                                        <p className="text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-2xl italic border border-slate-100">
                                            "{selectedLog.private_notes}"
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Button to Log or Edit Record */}
                            <button
                                type="button"
                                onClick={() => openLoggerForDate(selectedDate)}
                                className="w-full py-3 bg-[#BE123C] hover:bg-[#9F1239] active:scale-95 text-white font-bold rounded-2xl text-xs shadow-md shadow-rose-200/60 transition flex items-center justify-center space-x-2"
                            >
                                <Plus className="w-4 h-4" />
                                <span>
                                    {selectedLog
                                        ? `Edit Record for ${formatDisplayDate(selectedDate)}`
                                        : `Log Symptoms for ${formatDisplayDate(selectedDate)}`}
                                </span>
                            </button>
                        </div>
                    </div>
                )}

                {/* 5. RECENT LOGS LIST (SHARED AT BOTTOM) */}
                <div className="bg-white rounded-3xl p-4 shadow-xs border border-rose-150/80">
                    <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100">
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                            Recent Recorded Days
                        </h3>
                        <span className="text-[10px] text-slate-400 font-medium">Last 5 records</span>
                    </div>

                    <div className="space-y-2">
                        {logs.length === 0 ? (
                            <p className="text-xs text-slate-400 py-3 text-center">No symptoms logged yet.</p>
                        ) : (
                            logs.slice(0, 5).map((log) => (
                                <div
                                    key={log.id}
                                    onClick={() => openLoggerForDate(log.logged_date)}
                                    className="p-3 rounded-2xl bg-slate-50 hover:bg-rose-50/60 transition cursor-pointer flex items-center justify-between border border-slate-100/80 active:scale-[0.99]"
                                >
                                    <div className="flex items-center space-x-2.5">
                                        <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                                            <Droplet className="w-4 h-4 text-rose-600" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-800">{formatDisplayDate(log.logged_date)}</p>
                                            <p className="text-[10px] text-slate-500 capitalize">
                                                Flow: {log.flow_intensity} • {log.pad_changes_count || 0} pads
                                            </p>
                                        </div>
                                    </div>

                                    <div className="text-right">
                                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                                            {log.symptoms?.length || 0} symptoms
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* DAILY CHECK-IN MODAL (Minimal Check-in Flow) */}
            <DailyCheckInModal
                open={showLoggerModal}
                onClose={() => setShowLoggerModal(false)}
                loggedDate={data.logged_date || selectedDate}
                initialFlow={data.flow_intensity || 'none'}
                initialSymptoms={data.symptoms || []}
                initialMoods={data.moods || []}
                initialNotes={data.private_notes || ''}
            />

            {/* EXPORT HEALTHCARE SUMMARY SHEET */}
            {showExportModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fadeIn rounded-[40px] overflow-hidden">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowExportModal(false)}
                    />
                    <div className="relative bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl space-y-4 border border-rose-100 z-10">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                                    <HeartPulse className="w-4 h-4 text-rose-600" />
                                </div>
                                <h3 className="font-bold text-sm text-slate-900">{t('cycle_export_title', 'Healthcare Summary')}</h3>
                            </div>
                            <button onClick={() => setShowExportModal(false)} className="text-slate-400 p-1">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                            {t('cycle_export_desc', 'Confidential medical summary to present to your clinic or school nurse:')}
                        </p>

                        <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1.5 text-slate-800">
                            <p><strong>{t('cycle_export_rhythm', 'Cycle Rhythm:')}</strong> Regular {profile?.average_cycle_length || 28}-day cycle</p>
                            <p><strong>{t('cycle_export_duration', 'Period Duration:')}</strong> ~{profile?.average_period_length || 5} days average</p>
                            <p><strong>{t('cycle_export_last', 'Last Recorded:')}</strong> {profile?.last_period_start || 'Recent cycle'}</p>
                            <p><strong>{t('cycle_export_pads', 'Pad Changes:')}</strong> Standard frequency logged</p>
                            <p><strong>{t('cycle_export_symptoms', 'Recorded Symptoms:')}</strong> Mild cramps, fatigue</p>
                        </div>

                        <div className="flex items-center space-x-2 pt-1">
                            <button
                                onClick={() => { window.print(); setShowExportModal(false); }}
                                className="flex-1 py-2.5 bg-[#9B5DE5] hover:bg-[#8B4CD6] text-white rounded-full text-xs font-bold shadow-md shadow-purple-300/40 transition"
                            >
                                {t('cycle_export_print', 'Print / PDF')}
                            </button>
                            <button
                                onClick={() => setShowExportModal(false)}
                                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl text-xs font-semibold transition"
                            >
                                {t('close', 'Close')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <CycleManagementModal
                key={`${showManageModal}-${manageTab}`}
                open={showManageModal}
                onClose={() => setShowManageModal(false)}
                initialTab={manageTab}
                profile={profile}
                prediction={prediction}
                missedCycles={missedCycles}
            />
        </MobileAppLayout>
    );
}
