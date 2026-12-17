import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import DetailedCycleWheel from '@/Components/Cycle/DetailedCycleWheel';
import {
    BookOpen,
    Sparkles,
    MapPin,
    ShieldCheck,
    Heart,
    Users,
    ArrowRight,
    PhoneCall,
    Calendar,
    Lock,
    CheckCircle2,
} from 'lucide-react';

const STORAGE_KEY = 'mwezi_guest_cycle_preview';

function getDefaultStartDate() {
    const d = new Date();
    d.setDate(d.getDate() - 4);
    return d.toISOString().slice(0, 10);
}

export default function Explore() {
    const [lastPeriodStart, setLastPeriodStart] = useState(getDefaultStartDate);
    const [cycleLength, setCycleLength] = useState(28);
    const [periodLength, setPeriodLength] = useState(5);
    const [selectedPhaseId, setSelectedPhaseId] = useState(null);

    useEffect(() => {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed?.lastPeriodStart) setLastPeriodStart(parsed.lastPeriodStart);
            if (parsed?.cycleLength) setCycleLength(Number(parsed.cycleLength));
            if (parsed?.periodLength) setPeriodLength(Number(parsed.periodLength));
        } catch {
            // Ignore malformed local preview data
        }
    }, []);

    useEffect(() => {
        try {
            window.localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ lastPeriodStart, cycleLength, periodLength })
            );
        } catch {
            // Ignore private-mode storage restrictions
        }
    }, [lastPeriodStart, cycleLength, periodLength]);

    const cycleStats = useMemo(() => {
        const start = new Date(`${lastPeriodStart}T00:00:00`);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (Number.isNaN(start.getTime())) {
            return { currentCycleDay: 1, daysUntilNextPeriod: cycleLength, phaseLabel: 'Menstruation' };
        }

        const diffDays = Math.max(0, Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
        const currentCycleDay = (diffDays % cycleLength) + 1;
        const daysUntilNextPeriod = Math.max(1, cycleLength - currentCycleDay + 1);

        const ovPeak = Math.max(periodLength + 2, cycleLength - 14);
        const ovStart = Math.max(periodLength + 1, ovPeak - 2);
        const ovEnd = Math.min(cycleLength - 2, ovPeak + 2);

        let phaseLabel = 'Luteal Phase';
        if (currentCycleDay <= periodLength) phaseLabel = 'Menstruation';
        else if (currentCycleDay < ovStart) phaseLabel = 'Follicular Phase';
        else if (currentCycleDay <= ovEnd) phaseLabel = 'Ovulation';

        return { currentCycleDay, daysUntilNextPeriod, phaseLabel };
    }, [lastPeriodStart, cycleLength, periodLength]);

    const quickFeatures = [
        {
            title: 'Learn Hub',
            description: 'Verified menstrual health guides & videos',
            href: '/learn',
            icon: BookOpen,
            tone: 'bg-m3-primary-container text-m3-on-primary-container',
        },
        {
            title: 'Ask Luna AI',
            description: 'Try 5 private questions for free',
            href: '/luna/guest',
            icon: Sparkles,
            tone: 'bg-m3-secondary-container text-m3-on-secondary-container',
        },
        {
            title: 'Free Pad Hubs',
            description: 'Find nearby clinics & free pad hubs',
            href: '/support/map',
            icon: MapPin,
            tone: 'bg-m3-tertiary-container text-m3-on-tertiary-container',
        },
        {
            title: 'Myths vs. Facts',
            description: 'Bust period taboos with clear science',
            href: '/learn/myths-facts',
            icon: ShieldCheck,
            tone: 'bg-m3-surface-container-high text-m3-on-surface',
        },
    ];

    return (
        <MobileAppLayout title="Explore Mwezi">
            <Head title="Explore Mwezi — Guest Mode" />

            <div className="max-w-3xl mx-auto px-4 py-4 space-y-4">
                {/* Guest Welcome Hero */}
                <section className="bg-m3-primary-container text-m3-on-primary-container rounded-m3-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-m3-surface/80 text-m3-primary text-[11px] font-bold tracking-wide uppercase">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Guest Preview Mode
                            </span>
                            <h1 className="text-xl font-extrabold tracking-tight text-m3-on-primary-container">
                                Explore Mwezi Freely &amp; Privately
                            </h1>
                            <p className="text-sm text-m3-on-primary-container/85 leading-relaxed">
                                Read verified guides, locate free sanitary pad hubs and clinics across Zambia, preview your cycle phases, or ask Luna AI up to 5 questions — no account required.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Link
                            href="/register"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold shadow-sm hover:opacity-95 transition-opacity"
                        >
                            Create Free Private Account
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-m3-surface text-m3-on-surface text-xs font-bold border border-m3-outline-variant hover:bg-m3-surface-container-low transition-colors"
                        >
                            Sign In
                        </Link>
                    </div>
                </section>

                {/* Quick Access Feature Grid */}
                <section className="grid grid-cols-2 gap-3">
                    {quickFeatures.map((item) => {
                        const Icon = item.icon;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="bg-m3-surface-container-lowest border border-m3-outline-variant/60 rounded-m3-lg p-3.5 flex flex-col justify-between gap-2.5 hover:bg-m3-surface-container-low transition-colors"
                            >
                                <div className={`w-10 h-10 rounded-m3-md flex items-center justify-center ${item.tone}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-sm font-bold text-m3-on-surface leading-snug">
                                        {item.title}
                                    </h2>
                                    <p className="text-xs text-m3-on-surface-variant mt-0.5 leading-snug">
                                        {item.description}
                                    </p>
                                </div>
                            </Link>
                        );
                    })}
                </section>

                {/* Interactive Local-Only Cycle Preview */}
                <section className="bg-m3-surface-container-lowest border border-m3-outline-variant/60 rounded-m3-xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <div className="flex items-center gap-1.5 text-xs font-bold text-m3-primary uppercase tracking-wide">
                                <Calendar className="w-3.5 h-3.5" />
                                Interactive Cycle Preview
                            </div>
                            <h2 className="text-base font-extrabold text-m3-on-surface mt-0.5">
                                Preview Your Cycle Phases &amp; Flow Guide
                            </h2>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-m3-surface-container text-[11px] font-semibold text-m3-on-surface-variant">
                            <Lock className="w-3 h-3" />
                            Saved only on this device
                        </span>
                    </div>

                    {/* Compact Calculator Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-m3-surface-container-low rounded-m3-lg p-3">
                        <label className="block">
                            <span className="block text-[11px] font-bold text-m3-on-surface-variant mb-1">
                                Last Period Start
                            </span>
                            <input
                                type="date"
                                value={lastPeriodStart}
                                max={new Date().toISOString().slice(0, 10)}
                                onChange={(e) => setLastPeriodStart(e.target.value)}
                                className="w-full rounded-m3-md border border-m3-outline-variant bg-m3-surface text-m3-on-surface text-xs font-semibold px-2.5 py-2 focus:border-m3-primary focus:ring-m3-primary"
                            />
                        </label>
                        <label className="block">
                            <span className="block text-[11px] font-bold text-m3-on-surface-variant mb-1">
                                Cycle Length ({cycleLength} days)
                            </span>
                            <input
                                type="range"
                                min={21}
                                max={40}
                                value={cycleLength}
                                onChange={(e) => setCycleLength(Number(e.target.value))}
                                className="w-full accent-m3-primary mt-2"
                            />
                        </label>
                        <label className="block">
                            <span className="block text-[11px] font-bold text-m3-on-surface-variant mb-1">
                                Period Days ({periodLength} days)
                            </span>
                            <input
                                type="range"
                                min={2}
                                max={9}
                                value={periodLength}
                                onChange={(e) => setPeriodLength(Number(e.target.value))}
                                className="w-full accent-m3-primary mt-2"
                            />
                        </label>
                    </div>

                    {/* Live Cycle Status Pill */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-m3-lg bg-m3-secondary-container/60 text-m3-on-secondary-container text-xs font-semibold">
                        <span>
                            Estimated Day <strong>{cycleStats.currentCycleDay}</strong> ·{' '}
                            <strong>{cycleStats.phaseLabel}</strong>
                        </span>
                        <span>
                            ~<strong>{cycleStats.daysUntilNextPeriod}</strong> day(s) to next period
                        </span>
                    </div>

                    <DetailedCycleWheel
                        cycleLength={cycleLength}
                        periodLength={periodLength}
                        currentCycleDay={cycleStats.currentCycleDay}
                        daysUntilNextPeriod={cycleStats.daysUntilNextPeriod}
                        selectedPhaseId={selectedPhaseId}
                        onSelectPhase={setSelectedPhaseId}
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-m3-outline-variant/50">
                        <p className="text-xs text-m3-on-surface-variant">
                            Want daily morning/afternoon/evening reminders, symptom logs, missed-cycle guidance, and Community access?
                        </p>
                        <Link
                            href="/register"
                            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold hover:opacity-95 transition-opacity"
                        >
                            Save My Cycle Free
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </section>

                {/* More Ways to Engage + Helplines */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Link
                        href="/sponsor"
                        className="bg-m3-surface-container-lowest border border-m3-outline-variant/60 rounded-m3-lg p-3.5 flex items-center gap-3 hover:bg-m3-surface-container-low transition-colors"
                    >
                        <div className="w-10 h-10 rounded-m3-md bg-m3-tertiary-container text-m3-on-tertiary-container flex items-center justify-center shrink-0">
                            <Heart className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-m3-on-surface">Sponsor a Girl</h3>
                            <p className="text-xs text-m3-on-surface-variant">
                                Donate reusable dignity kits directly to schools in Zambia.
                            </p>
                        </div>
                    </Link>

                    <Link
                        href="/team"
                        className="bg-m3-surface-container-lowest border border-m3-outline-variant/60 rounded-m3-lg p-3.5 flex items-center gap-3 hover:bg-m3-surface-container-low transition-colors"
                    >
                        <div className="w-10 h-10 rounded-m3-md bg-m3-surface-container-high text-m3-on-surface flex items-center justify-center shrink-0">
                            <Users className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-m3-on-surface">Meet the Mwezi Team</h3>
                            <p className="text-xs text-m3-on-surface-variant">
                                Learn about the creators and Play it Forward Zambia.
                            </p>
                        </div>
                    </Link>
                </section>

                {/* Confidential 24/7 Emergency Helplines */}
                <section className="bg-m3-error-container/50 border border-m3-error/25 rounded-m3-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                        <PhoneCall className="w-4 h-4 text-m3-error shrink-0 mt-0.5" />
                        <div className="text-xs text-m3-on-error-container">
                            <strong>Need urgent confidential help?</strong> Call{' '}
                            <a href="tel:116" className="underline font-bold">
                                Toll-Free 116
                            </a>{' '}
                            (Childline / Lifeline Zambia) or{' '}
                            <a href="tel:992" className="underline font-bold">
                                Toll-Free 992
                            </a>{' '}
                            (GBV Support) — 24/7, free &amp; private.
                        </div>
                    </div>
                </section>
            </div>
        </MobileAppLayout>
    );
}
