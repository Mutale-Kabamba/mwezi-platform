import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import SharedMonthlyCalendar from '@/Components/Parent/SharedMonthlyCalendar';
import {
    BookOpen,
    Calendar,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Clock,
    Droplet,
    HeartHandshake,
    Lock,
    MapPin,
    MessageCircle,
    Plus,
    Send,
    Share2,
} from 'lucide-react';

export default function MotherDashboardView({
    firstName = 'Mama',
    formattedToday = '',
    canUsePersonalTracker = false,
    cycleInfo = {},
    activeFlow = 'none',
    isSubmittingQuickLog = false,
    quickLogStatus = '',
    onQuickLog,
    onOpenSelfCheckIn,
    childrenSummaries = [],
    parentDashboard = {},
}) {
    const [selectedTab, setSelectedTab] = useState(
        childrenSummaries.length > 0 ? `child-${childrenSummaries[0].connection_id}` : (canUsePersonalTracker ? 'self' : 'none')
    );
    const [showCalendarDrawer, setShowCalendarDrawer] = useState(false);
    const [learningExpanded, setLearningExpanded] = useState(false);
    const [activeEducationHub, setActiveEducationHub] = useState('mother_centre');
    const [sendingAction, setSendingAction] = useState(false);

    const activeChild = childrenSummaries.find((c) => `child-${c.connection_id}` === selectedTab)
        || childrenSummaries[0]
        || null;

    const tracks = parentDashboard?.tracks || {};
    const hubTabs = [
        {
            id: 'mother_centre',
            personaParam: 'mother_guardian',
            label: 'Parent Coaching',
            subtitle: 'Puberty, products, nutrition, red flags & open talks',
            items: tracks.mother_centre || [],
            accent: 'text-[#7C3AED] bg-purple-50',
        },
        {
            id: 'hygiene_education',
            personaParam: 'hygiene_guide',
            label: 'Hygiene Guide',
            subtitle: 'Cleaning, 4–6h changing, school & low-water care',
            items: tracks.hygiene_education || [],
            accent: 'text-emerald-700 bg-emerald-50',
        },
        {
            id: 'disposal_education',
            personaParam: 'disposal_guide',
            label: 'Safe Disposal',
            subtitle: 'Wrapping pads, never flushing, reusable storage & waste',
            items: tracks.disposal_education || [],
            accent: 'text-rose-600 bg-rose-50',
        },
    ];
    const currentHub = hubTabs.find((h) => h.id === activeEducationHub) || hubTabs[0];
    const recommendedHubCourse = currentHub.items?.[0] || null;

    const shareGuideWithDaughter = (resource) => {
        if (!activeChild || sendingAction) return;
        setSendingAction(true);
        router.post(
            route('family-connect.send'),
            {
                trusted_connection_id: activeChild.connection_id,
                message_type: 'shared_resource',
                shared_resource_id: resource.id,
                body: `Hi ${(activeChild.primary_name || '').split(' ')[0]}! Let's read "${resource.title}" together whenever you have a moment 💜`,
            },
            {
                preserveScroll: true,
                onFinish: () => setSendingAction(false),
            }
        );
    };

    const sendQuickCheckIn = (text) => {
        if (!activeChild || sendingAction) return;
        setSendingAction(true);
        router.post(
            route('family-connect.send'),
            {
                trusted_connection_id: activeChild.connection_id,
                message_type: 'check_in',
                body: text,
            },
            {
                preserveScroll: true,
                onFinish: () => setSendingAction(false),
            }
        );
    };

    const updateSupportRequest = (msgId, status, note) => {
        if (sendingAction) return;
        setSendingAction(true);
        router.patch(
            route('family-connect.status', msgId),
            {
                request_status: status,
                reply_note: note,
            },
            {
                preserveScroll: true,
                onFinish: () => setSendingAction(false),
            }
        );
    };

    const avgCycle = cycleInfo?.average_cycle_length || 28;
    const daysLeft = Number(cycleInfo?.days_until_next ?? 14);
    const ringRadius = 34;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const selfProgress = Math.max(0.08, Math.min(1, (avgCycle - daysLeft) / avgCycle));
    const selfRingOffset = ringCircumference * (1 - selfProgress);

    return (
        <div className="space-y-4 pb-4">
            {/* 0. HEADER GREETING & MOTHER PERSPECTIVE PILL */}
            <div className="flex items-end justify-between px-1 pt-1">
                <div>
                    <p className="text-[11px] font-medium text-[#8A7F99]">{formattedToday}</p>
                    <h1 className="text-[22px] font-semibold tracking-tight text-[#2D2638] leading-tight mt-0.5">
                        Hi, {firstName}
                    </h1>
                </div>
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/85 border border-white text-[10.5px] font-semibold text-rose-600 shadow-2xs">
                    <HeartHandshake className="w-3 h-3" />
                    <span>Mother &amp; Guardian Hub</span>
                </span>
            </div>

            {/* SWITCHER: DAUGHTERS + OPTIONAL PERSONAL CYCLE */}
            {(childrenSummaries.length > 0 || canUsePersonalTracker) && (
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar px-0.5">
                    {childrenSummaries.map((c) => {
                        const tabId = `child-${c.connection_id}`;
                        const active = selectedTab === tabId;
                        return (
                            <button
                                key={tabId}
                                type="button"
                                onClick={() => setSelectedTab(tabId)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                                    active
                                        ? 'bg-[#7C3AED] text-white shadow-2xs'
                                        : 'bg-white/80 text-[#5E546B] border border-white hover:bg-white'
                                }`}
                            >
                                <span>{(c.primary_name || 'Daughter').split(' ')[0]}&apos;s Journey</span>
                                {(c.unread_messages_count > 0 || (c.pending_support_requests?.length || 0) > 0) && (
                                    <span className="w-2 h-2 rounded-full bg-rose-400" />
                                )}
                            </button>
                        );
                    })}
                    {canUsePersonalTracker && (
                        <button
                            type="button"
                            onClick={() => setSelectedTab('self')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 ${
                                selectedTab === 'self'
                                    ? 'bg-[#2D2638] text-white shadow-2xs'
                                    : 'bg-white/80 text-[#5E546B] border border-white hover:bg-white'
                            }`}
                        >
                            My Personal Cycle
                        </button>
                    )}
                </div>
            )}

            {/* OPTIONAL MOTHER PERSONAL CYCLE VIEW */}
            {selectedTab === 'self' && canUsePersonalTracker && (
                <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-4">
                    <div className="flex items-center space-x-4">
                        <Link href="/cycle" className="relative w-20 h-20 flex items-center justify-center shrink-0">
                            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                                <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#F3E8FF" strokeWidth="6" />
                                <circle
                                    cx="40"
                                    cy="40"
                                    r={ringRadius}
                                    fill="none"
                                    stroke="#7C3AED"
                                    strokeWidth="6"
                                    strokeLinecap="round"
                                    strokeDasharray={ringCircumference}
                                    strokeDashoffset={selfRingOffset}
                                />
                            </svg>
                            <div className="absolute text-center">
                                <span className="text-xl font-bold text-[#2D2638] leading-none block">{daysLeft}</span>
                                <span className="text-[9.5px] font-medium text-[#8A7F99] block mt-0.5">days</span>
                            </div>
                        </Link>
                        <div className="flex-1 min-w-0 space-y-1.5">
                            <p className="text-[11px] font-medium text-[#8A7F99]">
                                My Next Period · {cycleInfo.next_period_date || 'Upcoming'}
                            </p>
                            <p className="text-xs text-[#3C334B] leading-snug line-clamp-2">
                                {cycleInfo.phase_description}
                            </p>
                            <button
                                type="button"
                                onClick={onOpenSelfCheckIn}
                                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-[#7C3AED] text-white text-[11px] font-semibold"
                            >
                                <Plus className="w-3 h-3" />
                                <span>{cycleInfo.has_logged_today ? 'Update Log' : 'Log Today'}</span>
                            </button>
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100/90 space-y-2">
                        <div className="flex items-center justify-between text-[10.5px]">
                            <span className="font-medium text-[#8A7F99]">Quick flow check-in</span>
                            {quickLogStatus ? (
                                <span className="font-semibold text-emerald-600">✓ {quickLogStatus}</span>
                            ) : (
                                <span className="text-[#B0A6BE]">1-tap save</span>
                            )}
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                            {[
                                { id: 'none', label: 'None' },
                                { id: 'spotting', label: 'Spot' },
                                { id: 'light', label: 'Light' },
                                { id: 'medium', label: 'Med' },
                                { id: 'heavy', label: 'Heavy' },
                            ].map((flow) => (
                                <button
                                    key={flow.id}
                                    type="button"
                                    disabled={isSubmittingQuickLog}
                                    onClick={() => onQuickLog && onQuickLog(flow.id)}
                                    className={`py-1.5 rounded-full text-[10.5px] font-medium transition ${
                                        activeFlow === flow.id
                                            ? 'bg-[#2D2638] text-white font-semibold'
                                            : 'bg-slate-100/80 text-[#6E637C]'
                                    }`}
                                >
                                    {flow.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* EMPTY STATE WHEN NO DAUGHTER LINKED YET */}
            {childrenSummaries.length === 0 && selectedTab !== 'self' && (
                <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 border border-white text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
                        <HeartHandshake className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-sm font-bold text-[#2D2638]">Connect With Your Daughter</h2>
                        <p className="text-xs text-[#6E637C] leading-relaxed">
                            Create a safe account for a child aged 15 &amp; below or link your daughter&apos;s share code to guide her learning and support her cycle readiness.
                        </p>
                    </div>
                    <Link
                        href="/trusted-circle/companion"
                        className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                    >
                        <span>Add or Link Daughter</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>
            )}

            {/* DAUGHTER-FOCUSED MOTHER DASHBOARD SECTIONS */}
            {activeChild && selectedTab !== 'self' && (
                <>
                    {/* PILLAR 6 ALERT: ACTIVE SUPPORT REQUESTS FROM DAUGHTER (Inline Response) */}
                    {activeChild.pending_support_requests?.length > 0 && (
                        <div className="bg-gradient-to-br from-rose-50 to-purple-50 rounded-[24px] p-4 border border-rose-200/80 shadow-xs space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
                                    Support Request from {(activeChild.primary_name || '').split(' ')[0]}
                                </span>
                                <Link
                                    href={`/family-connect?connection=${activeChild.connection_id}`}
                                    className="text-[11px] font-bold text-[#7C3AED]"
                                >
                                    View in Connect →
                                </Link>
                            </div>
                            {activeChild.pending_support_requests.map((req) => (
                                <div key={req.id} className="bg-white/95 rounded-2xl p-3.5 space-y-2.5 border border-rose-100">
                                    <div className="flex items-center justify-between text-[10.5px]">
                                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold capitalize">
                                            {(req.request_category || 'support').replace(/_/g, ' ')}
                                        </span>
                                        <span className="text-[#8A7F99]">{req.created_at_human}</span>
                                    </div>
                                    <p className="text-xs text-[#2D2638] font-medium leading-relaxed">{req.body}</p>
                                    {req.response_note && (
                                        <div className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-[11px] text-[#5B21B6] font-medium">
                                            Your reply: &ldquo;{req.response_note}&rdquo;
                                        </div>
                                    )}
                                    <div className="flex items-center gap-2">
                                        {req.request_status === 'pending' && (
                                            <button
                                                type="button"
                                                disabled={sendingAction}
                                                onClick={() => updateSupportRequest(req.id, 'acknowledged', "I saw your request sweetheart — I'm on it! 💜")}
                                                className="flex-1 py-2 rounded-full bg-purple-100 hover:bg-purple-200 text-[#6D28D9] text-[11px] font-bold transition"
                                            >
                                                Acknowledge
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            disabled={sendingAction}
                                            onClick={() => updateSupportRequest(req.id, 'fulfilled', 'All sorted for you! Let me know if you need anything else ❤️')}
                                            className="flex-1 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold transition"
                                        >
                                            Mark Sorted ✓
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* PILLAR 2: MENSTRUAL HEALTH AWARENESS & CYCLE MONITORING */}
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-600 block">
                                    Cycle Awareness &amp; Readiness
                                </span>
                                <h2 className="text-[15px] font-bold text-[#2D2638] truncate">
                                    {activeChild.primary_name}
                                    {activeChild.child_age ? ` · Age ${activeChild.child_age}` : ''}
                                </h2>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 text-[10.5px] font-bold shrink-0">
                                {activeChild.cycle_shared
                                    ? (activeChild.has_started_period ? activeChild.phase : 'Pre-Menarche')
                                    : 'Private Mode'}
                            </span>
                        </div>

                        {activeChild.cycle_shared ? (
                            <>
                                {activeChild.has_started_period ? (
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div className="rounded-2xl bg-rose-50/70 border border-rose-100 p-3">
                                            <span className="text-[10px] font-semibold text-rose-700 uppercase block">
                                                Next Expected Start
                                            </span>
                                            <span className="text-sm font-extrabold text-[#2D2638] mt-0.5 block">
                                                {activeChild.predicted_start_date}
                                            </span>
                                            <span className="text-[10.5px] text-[#6E637C]">
                                                In ~{activeChild.days_until_next} {activeChild.days_until_next === 1 ? 'day' : 'days'}
                                                {activeChild.predicted_end_date ? ` (ends ~${activeChild.predicted_end_date})` : ''}
                                            </span>
                                        </div>
                                        <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3">
                                            <span className="text-[10px] font-semibold text-[#7C3AED] uppercase block">
                                                General Pattern
                                            </span>
                                            <span className="text-sm font-extrabold text-[#2D2638] mt-0.5 block">
                                                ~{activeChild.average_cycle_length}d Cycle
                                            </span>
                                            <span className="text-[10.5px] text-[#6E637C]">
                                                ~{activeChild.average_period_length} period days
                                            </span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3.5 text-xs text-[#3C334B] leading-relaxed">
                                        <strong>Preparing for First Period:</strong> Focus on puberty confidence, hygiene basics, and packing a starter pouch together before menarche begins.
                                    </div>
                                )}

                                {/* Support & Supply Reminder */}
                                <div className="rounded-2xl bg-amber-50/80 border border-amber-200/70 p-3 flex items-start gap-2.5">
                                    <Droplet className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                    <div className="text-xs text-[#3C334B] leading-snug">
                                        <span className="font-bold text-amber-900 block text-[11px]">Mother&apos;s Support Reminder</span>
                                        {activeChild.support_reminder}
                                    </div>
                                </div>

                                {/* Optional Shared Monthly Calendar & Cycle History Toggle */}
                                {(activeChild.shared_calendar || (activeChild.cycle_history?.length > 0)) && (
                                    <div className="space-y-3 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setShowCalendarDrawer((v) => !v)}
                                            className="w-full py-2 px-3.5 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 text-xs font-bold text-[#2D2638] flex items-center justify-between transition"
                                        >
                                            <span className="flex items-center gap-2">
                                                <Calendar className="w-4 h-4 text-rose-500" />
                                                <span>Monthly Overview &amp; Shared Cycle History</span>
                                            </span>
                                            <ChevronDown className={`w-4 h-4 transition-transform ${showCalendarDrawer ? 'rotate-180' : ''}`} />
                                        </button>

                                        {showCalendarDrawer && (
                                            <div className="space-y-3">
                                                {activeChild.shared_calendar && (
                                                    <SharedMonthlyCalendar
                                                        sharedCalendar={activeChild.shared_calendar}
                                                        isFirstYearMenarche={activeChild.is_first_year_menarche}
                                                        fatherMode={false}
                                                    />
                                                )}

                                                {activeChild.cycle_history?.length > 0 && (
                                                    <div className="rounded-2xl bg-slate-50/90 border border-slate-100 p-3.5 space-y-2">
                                                        <span className="text-[11px] font-bold text-[#2D2638] block">
                                                            Previously Shared Cycle Windows
                                                        </span>
                                                        <div className="space-y-1.5">
                                                            {activeChild.cycle_history.map((ep, idx) => (
                                                                <div key={idx} className="flex items-center justify-between text-[11px] bg-white px-3 py-2 rounded-xl border border-slate-100">
                                                                    <span className="font-semibold text-[#2D2638]">
                                                                        {ep.start_date} – {ep.end_date} ({ep.month_label})
                                                                    </span>
                                                                    <span className="text-[#7C3AED] font-bold">
                                                                        {ep.duration_days}d{ep.cycle_length_days ? ` · ${ep.cycle_length_days}d cycle` : ''}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="rounded-2xl bg-slate-50 p-3.5 text-xs text-[#5E546B] leading-relaxed flex items-start gap-2.5">
                                <Lock className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                                <span>
                                    Cycle dates are currently kept private by {activeChild.primary_name}. You can still support her learning journey and check in warmly via <strong>Connect</strong>.
                                </span>
                            </div>
                        )}

                        <p className="flex items-center gap-1.5 text-[10.5px] text-[#8A7F99] pt-1 border-t border-slate-100">
                            <Lock className="w-3 h-3 text-[#7C3AED] shrink-0" />
                            <span>Private diary notes and sensitive symptoms remain confidential.</span>
                        </p>
                    </div>

                    {/* PILLAR 1: DAUGHTER'S LEARNING — COLLAPSIBLE WITH KEY DETAILS */}
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-4 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3">
                        <button
                            type="button"
                            onClick={() => setLearningExpanded((v) => !v)}
                            className="w-full text-left space-y-2.5"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#7C3AED] block">
                                        Daughter&apos;s Learning
                                    </span>
                                    <h2 className="text-sm font-bold text-[#2D2638] truncate">
                                        What {(activeChild.primary_name || '').split(' ')[0]} Is Learning
                                    </h2>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {activeChild.learning?.shared && (
                                        <span className="text-[11px] font-extrabold text-[#7C3AED] bg-purple-50 px-2.5 py-0.5 rounded-full">
                                            {activeChild.learning.completed_count}/{activeChild.learning.total_available_count} ({activeChild.learning.overall_percent}%)
                                        </span>
                                    )}
                                    <ChevronDown
                                        className={`w-4 h-4 text-[#6E637C] transition-transform duration-200 ${
                                            learningExpanded ? 'rotate-180' : ''
                                        }`}
                                    />
                                </div>
                            </div>

                            {activeChild.learning?.shared && (
                                <div className="space-y-1">
                                    <div className="w-full h-1.5 bg-purple-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-[#7C3AED] to-rose-500 rounded-full transition-all"
                                            style={{ width: `${Math.max(5, activeChild.learning.overall_percent || 0)}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-[10.5px] text-[#7A6F8A]">
                                        <span>
                                            {activeChild.learning.completed_count} completed · {activeChild.learning.in_progress_count} in progress
                                        </span>
                                        <span className="font-semibold text-[#7C3AED]">
                                            {learningExpanded ? 'Hide details' : 'Tap for details'}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </button>

                        {learningExpanded && (
                            <div className="pt-2 border-t border-slate-100 space-y-3">
                                {activeChild.learning?.shared ? (
                                    <>
                                        {activeChild.learning.completed_modules?.length > 0 && (
                                            <div className="space-y-1.5">
                                                <span className="text-[10.5px] font-bold text-emerald-700 block">
                                                    ✓ Completed Milestones
                                                </span>
                                                {activeChild.learning.completed_modules.map((mod) => (
                                                    <Link
                                                        key={mod.id}
                                                        href={`/learn/article/${mod.slug}`}
                                                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs"
                                                    >
                                                        <div className="min-w-0 pr-2">
                                                            <p className="font-semibold text-[#2D2638] truncate">{mod.title}</p>
                                                            <p className="text-[10px] text-emerald-700">{mod.category_name}</p>
                                                        </div>
                                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                    </Link>
                                                ))}
                                            </div>
                                        )}

                                        {activeChild.learning.needs_attention_topics?.length > 0 && (
                                            <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5 space-y-1">
                                                <span className="text-[10.5px] font-bold text-amber-800 block">
                                                    Topics Needing Guidance
                                                </span>
                                                <div className="flex flex-wrap gap-1">
                                                    {activeChild.learning.needs_attention_topics.map((topic, idx) => (
                                                        <span key={idx} className="px-2 py-0.5 rounded-full bg-white text-amber-900 text-[10px] font-semibold border border-amber-200">
                                                            {topic}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {activeChild.learning.co_learning_recommendations?.length > 0 && (
                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-[10.5px] font-bold text-[#2D2638]">
                                                        Explore Together Next
                                                    </span>
                                                    <Link href="/learn" className="text-[10.5px] font-bold text-[#7C3AED]">
                                                        View more →
                                                    </Link>
                                                </div>
                                                {activeChild.learning.co_learning_recommendations.slice(0, 1).map((rec) => (
                                                    <div
                                                        key={rec.id}
                                                        className="p-3 rounded-2xl bg-slate-50/90 border border-slate-100 flex items-center justify-between gap-2"
                                                    >
                                                        <Link href={`/learn/article/${rec.slug}`} className="min-w-0 flex-1">
                                                            <span className="text-[10px] font-bold text-[#7C3AED]">{rec.category_name}</span>
                                                            <p className="text-xs font-bold text-[#2D2638] leading-snug truncate">{rec.title}</p>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            disabled={sendingAction}
                                                            onClick={() => shareGuideWithDaughter(rec)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold shrink-0"
                                                        >
                                                            <Share2 className="w-3 h-3" />
                                                            <span>Share</span>
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="text-xs text-[#6E637C]">
                                        Learning progress sharing is currently paused by your daughter.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* PILLAR 6: CHECK IN WITH — COMPACT PROPORTIONED CONNECT BUTTON */}
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-4 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                    <MessageCircle className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xs font-bold text-[#2D2638] truncate">
                                        Check In With {(activeChild.primary_name || '').split(' ')[0]}
                                    </h3>
                                    <p className="text-[10px] text-[#8A7F99] truncate">1-tap warm check-in message</p>
                                </div>
                            </div>
                            <Link
                                href={`/family-connect?connection=${activeChild.connection_id}`}
                                className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-[10.5px] font-bold shrink-0 whitespace-nowrap transition"
                            >
                                <span>Connect</span>
                                <ChevronRight className="w-3 h-3" />
                            </Link>
                        </div>

                        <div className="space-y-1.5">
                            {[
                                'Checking in sweetheart — do you have enough pads for school this week? 💜',
                                'How are you feeling today? Let me know if you need rest or warm tea.',
                                "So proud of what you're learning on Mwezi! Ask me anything anytime.",
                            ].map((prompt, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    disabled={sendingAction}
                                    onClick={() => sendQuickCheckIn(prompt)}
                                    className="text-left px-3 py-2 rounded-2xl bg-purple-50/70 hover:bg-purple-100/80 border border-purple-100 text-[11px] font-medium text-[#3C334B] transition active:scale-[0.99] flex items-center justify-between gap-2 w-full"
                                >
                                    <span className="line-clamp-1">{prompt}</span>
                                    <Send className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {/* PILLARS 3, 4 & 5: MOTHER'S EDUCATION — 1 UNCOMPLETED COURSE PER CATEGORY + VIEW MORE */}
            <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED] block">
                            Mother&apos;s Education
                        </span>
                        <h2 className="text-[15px] font-bold text-[#2D2638] truncate">
                            Recommended For You
                        </h2>
                    </div>
                    <Link
                        href={`/learn?persona=${currentHub.personaParam}`}
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#7C3AED] shrink-0 whitespace-nowrap"
                    >
                        <span>View more</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {/* 3 Category Pills */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-2xl">
                    {hubTabs.map((tab) => {
                        const isAct = activeEducationHub === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveEducationHub(tab.id)}
                                className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold transition text-center truncate ${
                                    isAct ? 'bg-[#2D2638] text-white shadow-2xs' : 'text-[#5E546B] hover:text-[#2D2638]'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <p className="text-[11px] text-[#6E637C] px-0.5">{currentHub.subtitle}</p>

                {recommendedHubCourse ? (
                    <div className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-2.5">
                        <Link href={`/learn/article/${recommendedHubCourse.slug}`} className="block space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${currentHub.accent}`}>
                                    Next Lesson · {currentHub.label}
                                </span>
                                {recommendedHubCourse.read_time_minutes && (
                                    <span className="text-[10px] text-[#8A7F99] inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        <span>{recommendedHubCourse.read_time_minutes} min</span>
                                    </span>
                                )}
                            </div>
                            <h3 className="text-xs font-bold text-[#2D2638] leading-snug">
                                {recommendedHubCourse.title}
                            </h3>
                            <p className="text-[11px] text-[#6E637C] line-clamp-2 leading-relaxed">
                                {recommendedHubCourse.summary}
                            </p>
                        </Link>
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60">
                            <Link
                                href={`/learn/article/${recommendedHubCourse.slug}`}
                                className="text-[11px] font-bold text-[#7C3AED] inline-flex items-center gap-1"
                            >
                                <BookOpen className="w-3.5 h-3.5" />
                                <span>Start Lesson</span>
                            </Link>
                            <div className="flex items-center gap-3">
                                {activeChild && (
                                    <button
                                        type="button"
                                        disabled={sendingAction}
                                        onClick={() => shareGuideWithDaughter(recommendedHubCourse)}
                                        className="text-[11px] font-bold text-rose-600 hover:text-rose-700 inline-flex items-center gap-1"
                                    >
                                        <Share2 className="w-3 h-3" />
                                        <span>Share</span>
                                    </button>
                                )}
                                <Link
                                    href={`/learn?persona=${currentHub.personaParam}`}
                                    className="text-[11px] font-semibold text-[#5E546B] hover:text-[#2D2638]"
                                >
                                    View more →
                                </Link>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-center space-y-1">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
                        <p className="text-xs font-bold text-emerald-900">
                            You&apos;ve completed all guides in {currentHub.label}!
                        </p>
                        <Link
                            href={`/learn?persona=${currentHub.personaParam}`}
                            className="inline-block text-[11px] font-bold text-[#7C3AED]"
                        >
                            Review completed lessons in Learn →
                        </Link>
                    </div>
                )}
            </div>

            {/* PILLAR 7: COMMUNITY & VERIFIED SUPPORT RESOURCES */}
            <div className="grid grid-cols-2 gap-2.5">
                <Link
                    href={`/community?topic=${parentDashboard?.parent_community_slug || 'parent-family-support'}`}
                    className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-1.5 hover:bg-white transition"
                >
                    <div className="w-9 h-9 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                        <HeartHandshake className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-bold text-[#2D2638]">Parent Discussions</h3>
                    <p className="text-[10.5px] text-[#7A6F8A] leading-snug">
                        Learn with other mothers &amp; verified specialists
                    </p>
                </Link>

                <Link
                    href="/support/map"
                    className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-1.5 hover:bg-white transition"
                >
                    <div className="w-9 h-9 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                        <MapPin className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-bold text-[#2D2638]">Support Orgs &amp; Hubs</h3>
                    <p className="text-[10.5px] text-[#7A6F8A] leading-snug">
                        Youth-friendly clinics &amp; local pad centres
                    </p>
                </Link>
            </div>
        </div>
    );
}
