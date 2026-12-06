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
    HeartHandshake,
    Info,
    Lock,
    MapPin,
    MessageCircle,
    Send,
    Share2,
    ShieldCheck,
    Users,
} from 'lucide-react';

export default function FatherDashboardView({
    firstName = 'Dad',
    formattedToday = '',
    childrenSummaries = [],
    parentDashboard = {},
}) {
    const [selectedIdx, setSelectedIdx] = useState(0);
    const [showCalendar, setShowCalendar] = useState(false);
    const [learningExpanded, setLearningExpanded] = useState(false);
    const [sendingAction, setSendingAction] = useState(false);

    const activeChild = childrenSummaries[selectedIdx] || childrenSummaries[0] || null;
    const recommendedFatherGuide = (parentDashboard?.tracks?.father_centre || [])[0] || null;

    const sendSupportCheckIn = (text) => {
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

    const shareGuideWithDaughter = (resource) => {
        if (!activeChild || sendingAction) return;
        setSendingAction(true);
        router.post(
            route('family-connect.send'),
            {
                trusted_connection_id: activeChild.connection_id,
                message_type: 'shared_resource',
                shared_resource_id: resource.id,
                body: `Hi ${(activeChild.primary_name || '').split(' ')[0]}, sharing this helpful Mwezi guide with you!`,
            },
            {
                preserveScroll: true,
                onFinish: () => setSendingAction(false),
            }
        );
    };

    const respondToSupportRequest = (msgId, status, note) => {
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

    return (
        <div className="space-y-4 pb-4">
            {/* HEADER GREETING & DIGNITY GUARDRAIL BADGE */}
            <div className="flex items-end justify-between px-1 pt-1">
                <div>
                    <p className="text-[11px] font-medium text-[#8A7F99]">{formattedToday}</p>
                    <h1 className="text-[22px] font-semibold tracking-tight text-[#2D2638] leading-tight mt-0.5">
                        Hi, {firstName}
                    </h1>
                </div>
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/85 border border-white text-[10.5px] font-semibold text-[#6D28D9] shadow-2xs">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Father&apos;s Support View</span>
                </span>
            </div>

            {/* MULTI-DAUGHTER SELECTOR */}
            {childrenSummaries.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar px-0.5">
                    {childrenSummaries.map((c, idx) => (
                        <button
                            key={c.connection_id}
                            type="button"
                            onClick={() => setSelectedIdx(idx)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 shrink-0 ${
                                selectedIdx === idx
                                    ? 'bg-[#7C3AED] text-white shadow-2xs'
                                    : 'bg-white/80 text-[#5E546B] border border-white hover:bg-white'
                            }`}
                        >
                            <span>Supporting {(c.primary_name || 'Daughter').split(' ')[0]}</span>
                            {(c.unread_messages_count > 0 || (c.pending_support_requests?.length || 0) > 0) && (
                                <span className="w-2 h-2 rounded-full bg-rose-400" />
                            )}
                        </button>
                    ))}
                </div>
            )}

            {/* EMPTY STATE IF NO DAUGHTER LINKED */}
            {!activeChild && (
                <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 border border-white text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center mx-auto">
                        <HeartHandshake className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-sm font-bold text-[#2D2638]">Support Your Daughter&apos;s Journey</h2>
                        <p className="text-xs text-[#6E637C] leading-relaxed">
                            Link your daughter&apos;s account or create an age 15 &amp; below profile to receive discreet supply requests, celebrate learning milestones, and stay prepared.
                        </p>
                    </div>
                    <Link
                        href="/trusted-circle/companion"
                        className="inline-flex items-center space-x-1.5 px-4 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                    >
                        <span>Link or Add Daughter</span>
                        <ChevronRight className="w-4 h-4" />
                    </Link>
                </div>
            )}

            {activeChild && (
                <>
                    {/* SECTION D (PRIORITY): DISCREET SUPPORT REQUESTS FROM DAUGHTER (Inline Response) */}
                    {activeChild.pending_support_requests?.length > 0 && (
                        <div className="bg-gradient-to-br from-purple-50 to-indigo-50 rounded-[24px] p-4 border border-purple-200/80 shadow-xs space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                                    Assistance Request · {(activeChild.primary_name || '').split(' ')[0]}
                                </span>
                                <Link
                                    href={`/family-connect?connection=${activeChild.connection_id}`}
                                    className="text-[11px] font-bold text-[#7C3AED]"
                                >
                                    View in Connect →
                                </Link>
                            </div>
                            {activeChild.pending_support_requests.map((req) => (
                                <div key={req.id} className="bg-white/95 rounded-2xl p-3.5 space-y-2.5 border border-purple-100">
                                    <div className="flex items-center justify-between text-[10.5px]">
                                        <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[#6D28D9] font-bold capitalize">
                                            {(req.request_category || 'Supplies / Support').replace(/_/g, ' ')}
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
                                                onClick={() => respondToSupportRequest(req.id, 'acknowledged', "Got your message — I'm taking care of this today 👍")}
                                                className="flex-1 py-2 rounded-full bg-purple-100 hover:bg-purple-200 text-[#6D28D9] text-[11px] font-bold transition"
                                            >
                                                On It 👍
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            disabled={sendingAction}
                                            onClick={() => respondToSupportRequest(req.id, 'fulfilled', 'Supplies / support sorted! Always here if you need anything.')}
                                            className="flex-1 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold transition"
                                        >
                                            Sorted ✓
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* SECTION A: DAUGHTER'S LEARNING — COLLAPSIBLE WITH KEY DETAILS */}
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
                                        {(activeChild.primary_name || 'Daughter').split(' ')[0]}&apos;s Milestones
                                    </h2>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {activeChild.learning?.shared && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
                                            {activeChild.learning.completed_count} Done ({activeChild.learning.overall_percent}%)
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
                                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-[#7C3AED] rounded-full transition-all"
                                            style={{ width: `${Math.max(5, activeChild.learning.overall_percent || 0)}%` }}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-[10.5px] text-[#7A6F8A]">
                                        <span>{activeChild.learning.in_progress_count} active topic(s)</span>
                                        <span className="font-semibold text-[#7C3AED]">
                                            {learningExpanded ? 'Hide details' : 'Tap for details'}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </button>

                        {learningExpanded && (
                            <div className="pt-2 border-t border-slate-100 space-y-2.5">
                                {activeChild.learning?.shared ? (
                                    <>
                                        {activeChild.learning.topics_overview?.length > 0 ? (
                                            <div className="space-y-1.5">
                                                <span className="text-[10.5px] font-bold text-[#2D2638] block">
                                                    General Topics Explored
                                                </span>
                                                {activeChild.learning.topics_overview.map((t, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-100 text-xs"
                                                    >
                                                        <span className="font-semibold text-[#2D2638] truncate pr-2">{t.topic}</span>
                                                        <span className="text-[10.5px] font-bold text-[#7C3AED] shrink-0">
                                                            {t.completed > 0 ? `${t.completed} done` : 'Exploring'}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-xs text-[#6E637C] bg-slate-50/90 rounded-xl p-3">
                                                {(activeChild.primary_name || 'Your daughter').split(' ')[0]} is getting started with Mwezi&apos;s puberty and hygiene modules.
                                            </p>
                                        )}

                                        {activeChild.learning.needs_attention_topics?.length > 0 && (
                                            <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-2.5 space-y-0.5">
                                                <span className="text-[10px] font-bold text-amber-900 block">
                                                    Topics Currently in Focus
                                                </span>
                                                <p className="text-[11px] text-amber-800">
                                                    {activeChild.learning.needs_attention_topics.join(' · ')}
                                                </p>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    <p className="text-xs text-[#6E637C]">
                                        General learning progress is currently set to private by your daughter.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* SECTION B: FIRST-YEAR MENSTRUAL CYCLE AWARENESS (NON-INTRUSIVE) */}
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED] block">
                                    Readiness &amp; Preparation
                                </span>
                                <h2 className="text-[15px] font-bold text-[#2D2638]">
                                    First-Year Cycle Awareness
                                </h2>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-purple-50 text-[#7C3AED] text-[10.5px] font-bold shrink-0">
                                {activeChild.cycle_shared ? activeChild.phase : 'Daughter-Controlled'}
                            </span>
                        </div>

                        <div className="rounded-2xl bg-purple-50/70 border border-purple-100 p-3.5 space-y-1">
                            <span className="text-[10.5px] font-bold text-[#6D28D9] uppercase tracking-wide block">
                                Practical Support Reminder
                            </span>
                            <p className="text-xs text-[#2D2638] leading-relaxed">
                                {activeChild.cycle_shared
                                    ? activeChild.support_reminder
                                    : 'Keep sanitary pads and basic pain relief stocked as normal household essentials so your daughter never has to worry.'}
                            </p>
                        </div>

                        <div className="rounded-2xl bg-slate-50/95 border border-slate-100 p-3.5 flex items-start gap-2.5">
                            <Info className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                            <div className="text-[11.5px] text-[#4A4158] leading-relaxed">
                                <strong className="text-[#2D2638] block mb-0.5">Why First-Year Cycles Vary</strong>
                                During the first 1–2 years of menstruation, periods are naturally irregular—sometimes arriving 21 to 45 days apart or skipping a month while hormones settle.
                            </div>
                        </div>

                        {activeChild.cycle_shared && activeChild.shared_calendar && (
                            <div className="space-y-2.5 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setShowCalendar((v) => !v)}
                                    className="w-full py-2 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 text-xs font-bold text-[#2D2638] flex items-center justify-between transition"
                                >
                                    <span className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-[#7C3AED]" />
                                        <span>Shared Monthly Start &amp; End Overview</span>
                                    </span>
                                    <ChevronDown className={`w-4 h-4 transition-transform ${showCalendar ? 'rotate-180' : ''}`} />
                                </button>
                                {showCalendar && (
                                    <SharedMonthlyCalendar
                                        sharedCalendar={activeChild.shared_calendar}
                                        isFirstYearMenarche={true}
                                        fatherMode={true}
                                    />
                                )}
                            </div>
                        )}
                    </div>

                    {/* SECTION D: CHECK IN WITH — COMPACT PROPORTIONED CONNECT BUTTON */}
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-4 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                                    <MessageCircle className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xs font-bold text-[#2D2638] truncate">
                                        Check In With {(activeChild.primary_name || '').split(' ')[0]}
                                    </h3>
                                    <p className="text-[10px] text-[#8A7F99] truncate">Easy, comfortable support messages</p>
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
                                "Hi! Heading to the shops — let me know here if we should restock pads or school supplies 👍",
                                'Just checking in — hope school is going well! Let me know if you need anything this week.',
                                'Proud of your learning milestones on Mwezi! Keep it up 🌟',
                            ].map((msg, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    disabled={sendingAction}
                                    onClick={() => sendSupportCheckIn(msg)}
                                    className="w-full text-left px-3 py-2 rounded-2xl bg-slate-50 hover:bg-purple-50/70 border border-slate-100 text-[11px] font-medium text-[#3C334B] flex items-center justify-between gap-2 transition"
                                >
                                    <span className="line-clamp-1">{msg}</span>
                                    <Send className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {/* SECTION C: FATHER'S LEARNING CENTRE — 1 UNCOMPLETED GUIDE + VIEW MORE */}
            <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-5 shadow-[0_8px_28px_-12px_rgba(45,38,56,0.10)] border border-white space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED] block">
                            Parent Learning Centre
                        </span>
                        <h2 className="text-[15px] font-bold text-[#2D2638] truncate">
                            Recommended Dad&apos;s Guide
                        </h2>
                    </div>
                    <Link
                        href="/learn?persona=father_guardian"
                        className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#7C3AED] shrink-0 whitespace-nowrap"
                    >
                        <span>View more</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {recommendedFatherGuide ? (
                    <div className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-2">
                        <Link href={`/learn/article/${recommendedFatherGuide.slug}`} className="block space-y-1">
                            <div className="flex items-center justify-between">
                                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#7C3AED] text-[10px] font-bold">
                                    Next Lesson
                                </span>
                                {recommendedFatherGuide.read_time_minutes && (
                                    <span className="text-[10px] text-[#8A7F99] inline-flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        <span>{recommendedFatherGuide.read_time_minutes} min</span>
                                    </span>
                                )}
                            </div>
                            <h3 className="text-xs font-bold text-[#2D2638] leading-snug">{recommendedFatherGuide.title}</h3>
                            <p className="text-[11px] text-[#6E637C] line-clamp-2 leading-relaxed">{recommendedFatherGuide.summary}</p>
                        </Link>
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60">
                            <Link
                                href={`/learn/article/${recommendedFatherGuide.slug}`}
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
                                        onClick={() => shareGuideWithDaughter(recommendedFatherGuide)}
                                        className="text-[11px] font-bold text-[#5E546B] hover:text-[#2D2638] inline-flex items-center gap-1"
                                    >
                                        <Share2 className="w-3 h-3" />
                                        <span>Share</span>
                                    </button>
                                )}
                                <Link href="/learn?persona=father_guardian" className="text-[11px] font-semibold text-[#5E546B]">
                                    View more →
                                </Link>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-center space-y-1">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 mx-auto" />
                        <p className="text-xs font-bold text-emerald-900">
                            All Father&apos;s Learning Centre guides completed!
                        </p>
                        <Link href="/learn?persona=father_guardian" className="inline-block text-[11px] font-bold text-[#7C3AED]">
                            Browse all guides →
                        </Link>
                    </div>
                )}
            </div>

            {/* COMMUNITY & PRIVACY SAFEGUARD FOOTER */}
            <div className="grid grid-cols-2 gap-2.5">
                <Link
                    href={`/community?topic=${parentDashboard?.parent_community_slug || 'parent-family-support'}`}
                    className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-1.5 hover:bg-white transition"
                >
                    <div className="w-9 h-9 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                        <Users className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-bold text-[#2D2638]">Parent Circle</h3>
                    <p className="text-[10.5px] text-[#7A6F8A] leading-snug">
                        Respectful discussions with other parents
                    </p>
                </Link>

                <Link
                    href="/support/map"
                    className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-1.5 hover:bg-white transition"
                >
                    <div className="w-9 h-9 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
                        <MapPin className="w-4 h-4" />
                    </div>
                    <h3 className="text-xs font-bold text-[#2D2638]">Verified Clinics</h3>
                    <p className="text-[10.5px] text-[#7A6F8A] leading-snug">
                        Find youth-friendly medical advice nearby
                    </p>
                </Link>
            </div>

            {/* SECTION E: EXPLICIT PRIVACY & NON-SURVEILLANCE NOTICE */}
            <div className="rounded-2xl bg-white/75 border border-white px-4 py-3 flex items-start gap-2.5 text-[11px] text-[#5E546B] leading-relaxed">
                <Lock className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                <span>
                    <strong className="text-[#2D2638]">Built for Support, Never Surveillance:</strong> Sensitive symptoms, personal health logs, and diary notes stay strictly private under your daughter&apos;s control.
                </span>
            </div>
        </div>
    );
}
