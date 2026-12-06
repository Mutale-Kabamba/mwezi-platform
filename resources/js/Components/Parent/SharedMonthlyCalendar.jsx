import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Info } from 'lucide-react';

const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

export default function SharedMonthlyCalendar({
    sharedCalendar,
    isFirstYearMenarche = true,
    fatherMode = false,
}) {
    const now = new Date();
    const [viewYear, setViewYear] = useState(sharedCalendar?.year || now.getFullYear());
    const [viewMonth, setViewMonth] = useState((sharedCalendar?.month ? sharedCalendar.month - 1 : now.getMonth()));

    if (!sharedCalendar) {
        return null;
    }

    const loggedSet = new Set(sharedCalendar.logged_period_dates || []);
    const predictedSet = new Set(sharedCalendar.predicted_period_dates || []);

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

    const cells = [];
    for (let i = 0; i < firstWeekday; i++) {
        cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        cells.push({
            day,
            dateStr,
            isLogged: loggedSet.has(dateStr),
            isPredicted: !loggedSet.has(dateStr) && predictedSet.has(dateStr),
        });
    }

    const goPrevMonth = () => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const goNextMonth = () => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    return (
        <div className="rounded-2xl bg-slate-50/90 border border-slate-100 p-3.5 space-y-3">
            {/* Start & End Overview Strip */}
            {(sharedCalendar.latest_start_date || sharedCalendar.latest_end_date) && (
                <div className="flex items-center justify-between text-[11px] bg-white rounded-xl px-3 py-2 border border-slate-100">
                    <span className="text-[#6E637C] font-medium">Recent Shared Period</span>
                    <span className="font-bold text-[#2D2638]">
                        {sharedCalendar.latest_start_date}
                        {sharedCalendar.latest_end_date && sharedCalendar.latest_end_date !== sharedCalendar.latest_start_date
                            ? ` – ${sharedCalendar.latest_end_date}`
                            : ''}
                    </span>
                </div>
            )}

            {/* Month Header */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={goPrevMonth}
                    className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#5E546B] hover:text-[#2D2638]"
                    aria-label="Previous Month"
                >
                    <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold text-[#2D2638]">
                    {MONTH_NAMES[viewMonth]} {viewYear}
                </span>
                <button
                    type="button"
                    onClick={goNextMonth}
                    className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#5E546B] hover:text-[#2D2638]"
                    aria-label="Next Month"
                >
                    <ChevronRight className="w-4 h-4" />
                </button>
            </div>

            {/* Weekday Headers */}
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-[#8A7F99]">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                    <span key={idx}>{d}</span>
                ))}
            </div>

            {/* Days Grid (Period Start/End & Expected Window ONLY — never fertility/ovulation) */}
            <div className="grid grid-cols-7 gap-1 text-center">
                {cells.map((cell, idx) => {
                    if (!cell) {
                        return <div key={`empty-${idx}`} className="h-7" />;
                    }
                    let dayCls = 'text-[#4A4158] bg-white/70';
                    if (cell.isLogged) {
                        dayCls = fatherMode
                            ? 'bg-[#7C3AED] text-white font-bold shadow-2xs'
                            : 'bg-rose-500 text-white font-bold shadow-2xs';
                    } else if (cell.isPredicted) {
                        dayCls = 'bg-purple-100 text-[#6D28D9] font-semibold border border-purple-200';
                    }

                    return (
                        <div
                            key={cell.dateStr}
                            className={`h-7 rounded-lg text-[11px] flex items-center justify-center ${dayCls}`}
                        >
                            {cell.day}
                        </div>
                    );
                })}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-4 text-[10px] text-[#6E637C] pt-0.5">
                <span className="inline-flex items-center gap-1.5">
                    <span className={`w-2.5 h-2.5 rounded-full ${fatherMode ? 'bg-[#7C3AED]' : 'bg-rose-500'}`} />
                    <span>Recorded Period Days</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-200 border border-purple-400" />
                    <span>Expected Window</span>
                </span>
            </div>

            {/* First-Years Cycle Education Callout */}
            {isFirstYearMenarche && (
                <div className="flex items-start gap-2 rounded-xl bg-purple-50/80 border border-purple-100 p-2.5 text-[11px] text-[#4A4158] leading-relaxed">
                    <Info className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                    <span>
                        <strong className="text-[#2D2638]">First-Years Cycle Note:</strong> During the first 1–2 years of menstruation, cycles often vary between 21 and 45 days or skip a month while hormones mature.
                    </span>
                </div>
            )}
        </div>
    );
}
