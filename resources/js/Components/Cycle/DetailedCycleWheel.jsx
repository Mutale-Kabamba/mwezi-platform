import React from 'react';

/**
 * Detailed Material 3 Expressive Menstrual Cycle Wheel (numbered Days 1..N)
 * with biological phase segments and flow / cervical fluid color guide.
 */
export default function DetailedCycleWheel({
    cycleLength = 28,
    periodLength = 5,
    currentCycleDay = 1,
    daysUntilNextPeriod = 28,
    selectedPhaseId,
    onSelectPhase,
}) {
    const ovPeakDay = Math.max(periodLength + 2, cycleLength - 14);
    const ovStartDay = Math.max(periodLength + 1, ovPeakDay - 2);
    const ovEndDay = Math.min(cycleLength - 2, ovPeakDay + 2);

    const phaseMeta = [
        {
            id: 'menstrual',
            label: 'Menstruation',
            range: `Days 1–${periodLength}`,
            color: '#4D9A8F',
            softBg: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
            swatches: [
                { label: 'Bright Red (Heavy)', hex: '#DC2626' },
                { label: 'Pink (Light / Mixed)', hex: '#F472B6' },
                { label: 'Brown / Dark Red / Black (Oxidized)', hex: '#5C2C29' },
            ],
            fluidGuide:
                'Bright red during heavier flow, pink on lighter days or mixed with fluid, and brown, dark red, or black at the start or end when slower flow gives blood more time to oxidize.',
        },
        {
            id: 'follicular',
            label: 'Follicular Phase',
            range: `Days ${periodLength + 1}–${ovStartDay - 1}`,
            color: '#E871B5',
            softBg: 'bg-m3-secondary-container text-m3-on-secondary-container',
            swatches: [
                { label: 'Lingering Shades', hex: '#B45368' },
                { label: 'Dry / Sticky', hex: '#E5D5C5' },
                { label: 'Creamy / Whitish', hex: '#F3EFE6' },
            ],
            fluidGuide:
                'Often starts with lingering period shades, then shifts to dry or sticky, moving to creamy or whitish fluid as estrogen rises.',
        },
        {
            id: 'ovulation',
            label: 'Ovulation',
            range: `Days ${ovStartDay}–${ovEndDay}`,
            color: '#3B9BB8',
            softBg: 'bg-m3-primary-container text-m3-on-primary-container',
            swatches: [
                { label: 'Clear Stretchy (Egg White)', hex: '#E0F2FE' },
                { label: 'Faint Pink Spotting', hex: '#FBCFE8' },
            ],
            fluidGuide:
                `Around Day ${ovPeakDay} in your ${cycleLength}-day cycle: cervical fluid is typically clear (like raw, stretchy egg white) due to peak estrogen, sometimes with a faint pink tinge from light ovulation spotting.`,
        },
        {
            id: 'luteal',
            label: 'Luteal Phase',
            range: `Days ${ovEndDay + 1}–${cycleLength}`,
            color: '#F29938',
            softBg: 'bg-amber-100 text-amber-950',
            swatches: [
                { label: 'White / Creamy', hex: '#F8F5EE' },
                { label: 'Slightly Yellow & Thicker', hex: '#FDE68A' },
            ],
            fluidGuide:
                'Progesterone rises after ovulation until the next period, and fluid usually turns white, creamy, or slightly yellow and thicker.',
        },
    ];

    const getPhaseForDay = (day) => {
        if (day <= periodLength) return phaseMeta[0];
        if (day >= ovStartDay && day <= ovEndDay) return phaseMeta[2];
        if (day > ovEndDay) return phaseMeta[3];
        return phaseMeta[1];
    };

    const currentPhase = getPhaseForDay(currentCycleDay);
    const activePhase = phaseMeta.find((p) => p.id === (selectedPhaseId || currentPhase.id)) || currentPhase;

    // SVG geometry with generous margins for outer phase labels (matching reference diagram)
    const cx = 210;
    const cy = 166;
    const rOuter = 112;
    const rInner = 78;
    const rLabel = 95;

    const polar = (r, deg) => {
        const rad = ((deg - 90) * Math.PI) / 180;
        return {
            x: cx + r * Math.cos(rad),
            y: cy + r * Math.sin(rad),
        };
    };

    const wedgePath = (startDeg, endDeg) => {
        const p1 = polar(rOuter, startDeg);
        const p2 = polar(rOuter, endDeg);
        const p3 = polar(rInner, endDeg);
        const p4 = polar(rInner, startDeg);
        const largeArc = endDeg - startDeg > 180 ? 1 : 0;
        return [
            `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
            `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
            `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
            `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
            'Z',
        ].join(' ');
    };

    const stepDeg = 360 / cycleLength;
    const days = Array.from({ length: cycleLength }, (_, idx) => idx + 1);
    const labelFontSize = cycleLength > 34 ? 7 : cycleLength > 30 ? 7.8 : 8.8;

    return (
        <div className="space-y-3">
            {/* Numbered Segmented Menstrual Cycle Wheel with Outer Phase Labels */}
            <div className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 p-3 flex flex-col items-center">
                <p className="text-m3-title-s text-m3-on-surface mb-1">The Menstrual Cycle</p>
                <div className="relative w-full max-w-[360px]">
                    <svg
                        viewBox="0 0 420 326"
                        className="w-full h-auto"
                        role="img"
                        aria-label={`Menstrual cycle wheel, Day ${currentCycleDay} of ${cycleLength}, currently in ${currentPhase.label}`}
                    >
                        {/* Soft inner background disc */}
                        <circle cx={cx} cy={cy} r={rInner - 2} fill="rgb(var(--m3-primary-container))" />

                        {/* Day 1..N outer numbered wedges */}
                        {days.map((day) => {
                            const startDeg = (day - 1) * stepDeg;
                            const endDeg = day * stepDeg;
                            const midDeg = startDeg + stepDeg / 2;
                            const phase = getPhaseForDay(day);
                            const isToday = day === currentCycleDay;
                            const isActivePhase = phase.id === activePhase.id;
                            const labelPos = polar(rLabel, midDeg);

                            return (
                                <g
                                    key={day}
                                    onClick={() => onSelectPhase(phase.id)}
                                    className="cursor-pointer"
                                >
                                    <path
                                        d={wedgePath(startDeg + 0.35, endDeg - 0.35)}
                                        fill={phase.color}
                                        opacity={isToday ? 1 : isActivePhase ? 0.94 : 0.72}
                                        stroke={isToday ? '#241C2E' : '#FFFFFF'}
                                        strokeWidth={isToday ? 2.4 : 0.9}
                                    />
                                    <text
                                        x={labelPos.x}
                                        y={labelPos.y}
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fill="#FFFFFF"
                                        fontSize={labelFontSize}
                                        fontWeight={isToday ? '800' : '600'}
                                    >
                                        {day}
                                    </text>
                                </g>
                            );
                        })}

                        {/* Subtle phase divider ring */}
                        <circle
                            cx={cx}
                            cy={cy}
                            r={rInner}
                            fill="none"
                            stroke="rgb(var(--m3-surface))"
                            strokeWidth="2"
                        />

                        {/* Center Readout inside SVG so it scales seamlessly */}
                        <text
                            x={cx}
                            y={cy - 22}
                            textAnchor="middle"
                            fill="rgb(var(--m3-on-primary-container))"
                            fontSize="9.5"
                            fontWeight="700"
                            opacity="0.8"
                        >
                            {currentPhase.label.toUpperCase()}
                        </text>
                        <text
                            x={cx}
                            y={cy + 4}
                            textAnchor="middle"
                            fill="rgb(var(--m3-on-primary-container))"
                            fontSize="24"
                            fontWeight="900"
                        >
                            Day {currentCycleDay}
                        </text>
                        <text
                            x={cx}
                            y={cy + 24}
                            textAnchor="middle"
                            fill="rgb(var(--m3-on-primary-container))"
                            fontSize="9.5"
                            fontWeight="600"
                            opacity="0.85"
                        >
                            of {cycleLength} · Next in {daysUntilNextPeriod}d
                        </text>

                        {/* OUTER PHASE LABELS (hugging each phase arc cleanly) */}
                        {/* Top-Right: Menstruation */}
                        <g onClick={() => onSelectPhase('menstrual')} className="cursor-pointer">
                            <text x="278" y="54" textAnchor="start" fill="#2F7A70" fontSize="11.5" fontWeight="700">
                                Days 1–{periodLength}
                            </text>
                            <text x="278" y="69" textAnchor="start" fill="#2F7A70" fontSize="11.5" fontWeight="600">
                                Menstruation
                            </text>
                        </g>

                        {/* Mid-Right: Follicular Phase */}
                        <g onClick={() => onSelectPhase('follicular')} className="cursor-pointer">
                            <text x="328" y="164" textAnchor="start" fill="#C2418A" fontSize="11.5" fontWeight="700">
                                Days {periodLength + 1}–{ovStartDay - 1}
                            </text>
                            <text x="328" y="179" textAnchor="start" fill="#C2418A" fontSize="11.5" fontWeight="600">
                                Follicular Phase
                            </text>
                        </g>

                        {/* Bottom: Ovulation */}
                        <g onClick={() => onSelectPhase('ovulation')} className="cursor-pointer">
                            <text x="210" y="302" textAnchor="middle" fill="#227994" fontSize="12" fontWeight="700">
                                Days {ovStartDay}–{ovEndDay} Ovulation
                            </text>
                        </g>

                        {/* Mid-Left: Luteal Phase */}
                        <g onClick={() => onSelectPhase('luteal')} className="cursor-pointer">
                            <text x="90" y="164" textAnchor="end" fill="#C86D0D" fontSize="11.5" fontWeight="700">
                                Days {ovEndDay + 1}–{cycleLength}
                            </text>
                            <text x="90" y="179" textAnchor="end" fill="#C86D0D" fontSize="11.5" fontWeight="600">
                                Luteal Phase
                            </text>
                        </g>
                    </svg>
                </div>

                {/* Compact 2x2 Phase Legend Selector */}
                <div className="grid grid-cols-2 gap-1.5 w-full mt-2 pt-2.5 border-t border-m3-outline-variant/60">
                    {phaseMeta.map((p) => {
                        const isSelected = activePhase.id === p.id;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => onSelectPhase(p.id)}
                                className={`px-2.5 py-2 rounded-m3-md text-left transition-all duration-m3-short flex items-center gap-2 ${
                                    isSelected
                                        ? 'bg-m3-surface-container-highest text-m3-on-surface ring-1 ring-m3-primary'
                                        : 'bg-m3-surface text-m3-on-surface-variant hover:bg-m3-surface-container'
                                }`}
                            >
                                <span
                                    className="w-3 h-3 rounded-full shrink-0"
                                    style={{ backgroundColor: p.color }}
                                />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-bold leading-tight">{p.label}</p>
                                    <p className="text-[10px] opacity-75 leading-tight">{p.range}</p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Detailed Flow & Cervical Fluid Color Guide for Selected Phase */}
            <div className="rounded-m3-xl bg-m3-surface-container-low border border-m3-outline-variant/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: activePhase.color }}
                        />
                        <h3 className="text-m3-title-s text-m3-on-surface">
                            {activePhase.label} ({activePhase.range})
                        </h3>
                    </div>
                    {activePhase.id === currentPhase.id && (
                        <span className="px-2 py-0.5 rounded-full bg-m3-primary text-m3-on-primary text-[10px] font-bold shrink-0">
                            Active Now
                        </span>
                    )}
                </div>

                <p className="text-m3-body-s text-m3-on-surface-variant leading-relaxed">
                    {activePhase.fluidGuide}
                </p>

                {/* Color Swatches */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {activePhase.swatches.map((swatch) => (
                        <span
                            key={swatch.label}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-m3-surface border border-m3-outline-variant/70 text-[10.5px] font-medium text-m3-on-surface"
                        >
                            <span
                                className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: swatch.hex }}
                            />
                            <span>{swatch.label}</span>
                        </span>
                    ))}
                </div>
            </div>
        </div>
    );
}
