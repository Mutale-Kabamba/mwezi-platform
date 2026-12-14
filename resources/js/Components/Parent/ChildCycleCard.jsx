import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import SharedMonthlyCalendar from '@/Components/Parent/SharedMonthlyCalendar';
import {
    Calendar,
    ChevronDown,
    Droplet,
    Info,
    Lock,
    Settings2,
    Sparkles,
} from 'lucide-react';

export default function ChildCycleCard({ child, fatherMode = false }) {
    const [openPanel, setOpenPanel] = useState(null); // 'calendar' | 'note' | null

    if (!child) return null;

    const cycleShared = Boolean(child.cycle_shared);
    const hasStarted = Boolean(child.has_started_period);
    const hasCalendarOrHistory =
        cycleShared && (Boolean(child.shared_calendar) || (child.cycle_history?.length || 0) > 0);
    const showFirstYearTipToggle = fatherMode || Boolean(child.is_first_year_menarche);
    const canManageChild = Boolean(child.is_15_or_below || child.is_under_15);

    const avgCycle = Number(child.average_cycle_length || 28);
    const daysLeft = Number(child.days_until_next ?? 14);
    const ringRadius = 30;
    const circumference = 2 * Math.PI * ringRadius;
    const progress =
        cycleShared && hasStarted
            ? Math.max(0.08, Math.min(1, (avgCycle - Math.min(avgCycle, Math.max(0, daysLeft))) / avgCycle))
            : 0.25;
    const strokeOffset = circumference * (1 - progress);

    const cleanPhaseLabel = !cycleShared
        ? 'Private'
        : hasStarted
          ? (child.phase || 'Active').replace(/\s*phase$/i, '')
          : 'Pre-Cycle';

    const togglePanel = (panel) => {
        setOpenPanel((curr) => (curr === panel ? null : panel));
    };

    return (
        <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-4 sm:p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3.5">
            {/* 1. COMPACT TOP HEADER: Name + Age on left, Soft Phase Pill on right */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-[15px] font-bold text-[#2D2638] leading-snug break-words">
                        {child.primary_name}
                    </h2>
                    {child.child_age && (
                        <span className="text-[11px] font-medium text-[#8A7F99] shrink-0">
                            · {child.child_age} yrs
                        </span>
                    )}
                </div>

                <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                        !cycleShared
                            ? 'bg-slate-100 text-[#5E546B]'
                            : fatherMode
                              ? 'bg-purple-50 text-[#6D28D9]'
                              : 'bg-rose-50 text-rose-600'
                    }`}
                >
                    {cleanPhaseLabel}
                </span>
            </div>

            {/* 2. CLEAN FOCAL ROW: Minimal Ring + Scannable Summary (Zero nested sub-boxes) */}
            <div className="flex items-center gap-3.5">
                {/* Left Circular Visual */}
                <div className="relative w-[72px] h-[72px] flex items-center justify-center shrink-0">
                    <svg className="w-[72px] h-[72px] -rotate-90" viewBox="0 0 72 72">
                        <circle
                            cx="36"
                            cy="36"
                            r={ringRadius}
                            fill="none"
                            stroke={!cycleShared ? '#F1F5F9' : fatherMode ? '#F3E8FF' : '#FFE4E6'}
                            strokeWidth="5.5"
                        />
                        {cycleShared && (
                            <circle
                                cx="36"
                                cy="36"
                                r={ringRadius}
                                fill="none"
                                stroke={fatherMode ? '#7C3AED' : '#F43F5E'}
                                strokeWidth="5.5"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={strokeOffset}
                            />
                        )}
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        {!cycleShared ? (
                            <Lock className="w-4 h-4 text-[#7C3AED]" />
                        ) : hasStarted ? (
                            <>
                                <span className="text-[18px] font-bold text-[#2D2638] leading-none">
                                    {daysLeft}
                                </span>
                                <span className="text-[9.5px] font-medium text-[#8A7F99] mt-0.5">
                                    {daysLeft === 1 ? 'day' : 'days'}
                                </span>
                            </>
                        ) : (
                            <>
                                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                                <span className="text-[9px] font-semibold text-[#6D28D9] mt-0.5">
                                    Ready
                                </span>
                            </>
                        )}
                    </div>
                </div>

                {/* Right Clean Typography & Pill Actions */}
                <div className="flex-1 min-w-0 space-y-1.5">
                    {cycleShared ? (
                        hasStarted ? (
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]">
                                <span className="font-semibold text-[#2D2638]">
                                    Expected {child.predicted_start_date}
                                </span>
                                <span className="text-[#B0A6BE]">•</span>
                                <span className="text-[#7A6F8A]">
                                    ~{avgCycle}d cycle · {child.average_period_length || 5}d period
                                </span>
                            </div>
                        ) : (
                            <p className="text-[11.5px] font-semibold text-[#6D28D9]">
                                Preparing for first period
                            </p>
                        )
                    ) : (
                        <p className="text-[11.5px] font-semibold text-[#5E546B]">
                            Cycle dates kept private
                        </p>
                    )}

                    <p className="text-xs text-[#4A4158] leading-snug">
                        {cycleShared
                            ? hasStarted
                                ? child.support_reminder
                                : 'Build confidence with puberty guides and pack a small school starter pouch together.'
                            : `Dates are private under ${(child.primary_name || 'her').split(' ')[0]}'s settings. Keep household pads stocked and check in warmly via Connect.`}
                    </p>

                    {/* Compact Action Pills */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {hasCalendarOrHistory && (
                            <button
                                type="button"
                                onClick={() => togglePanel('calendar')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition ${
                                    openPanel === 'calendar'
                                        ? 'bg-[#7C3AED] text-white'
                                        : 'bg-[#F3E8FF] hover:bg-purple-100 text-[#6D28D9]'
                                }`}
                            >
                                <Calendar className="w-3 h-3" />
                                <span>Calendar</span>
                                <ChevronDown
                                    className={`w-3 h-3 transition-transform ${
                                        openPanel === 'calendar' ? 'rotate-180' : ''
                                    }`}
                                />
                            </button>
                        )}

                        {showFirstYearTipToggle && (
                            <button
                                type="button"
                                onClick={() => togglePanel('note')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition ${
                                    openPanel === 'note'
                                        ? 'bg-[#2D2638] text-white'
                                        : 'bg-slate-100 hover:bg-slate-200/80 text-[#5E546B]'
                                }`}
                            >
                                <Info className="w-3 h-3" />
                                <span>1st-Year Tip</span>
                            </button>
                        )}

                        {canManageChild && (
                            <Link
                                href="/trusted-circle/companion"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/80 text-[#5E546B] text-[10.5px] font-semibold transition"
                            >
                                <Settings2 className="w-3 h-3" />
                                <span>Manage</span>
                            </Link>
                        )}
                    </div>
                </div>
            </div>

            {/* 3. EXPANDABLE FIRST-YEAR VARIABILITY NOTE (Hidden by default to keep card uncluttered) */}
            {openPanel === 'note' && (
                <div className="pt-2.5 border-t border-slate-100 flex items-start gap-2 text-[11px] text-[#4A4158] leading-relaxed">
                    <Droplet className="w-3.5 h-3.5 text-[#7C3AED] shrink-0 mt-0.5" />
                    <span>
                        <strong className="text-[#2D2638]">First-Year Cycles Vary Naturally:</strong>{' '}
                        During the first 1–2 years of menstruation, cycles often range from 21 to 45 days or skip a month while hormones mature. Private diary logs always stay confidential.
                    </span>
                </div>
            )}

            {/* 4. EXPANDABLE SHARED MONTHLY CALENDAR & COMPACT HISTORY */}
            {openPanel === 'calendar' && hasCalendarOrHistory && (
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {child.shared_calendar && (
                        <SharedMonthlyCalendar
                            sharedCalendar={child.shared_calendar}
                            isFirstYearMenarche={false}
                            fatherMode={fatherMode}
                        />
                    )}

                    {child.cycle_history?.length > 0 && (
                        <div className="space-y-1.5">
                            <span className="text-[10.5px] font-bold text-[#6E637C] px-0.5 block">
                                Recent Shared Windows
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {child.cycle_history.slice(0, 4).map((ep, idx) => (
                                    <span
                                        key={idx}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F5FC] border border-purple-100 text-[10.5px] text-[#2D2638]"
                                    >
                                        <span className="font-semibold">
                                            {ep.start_date} – {ep.end_date}
                                        </span>
                                        <span className="text-[#7C3AED] font-bold">{ep.duration_days}d</span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
