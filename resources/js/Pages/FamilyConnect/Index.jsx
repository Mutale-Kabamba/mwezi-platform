import React, { useState, useRef, useEffect } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    BookOpen,
    CheckCircle2,
    ChevronRight,
    Heart,
    HeartHandshake,
    Lock,
    MessageCircle,
    Package,
    Send,
    Share2,
    Sparkles,
    Stethoscope,
    Users,
    X,
} from 'lucide-react';

const DAUGHTER_SUPPORT_REQUESTS = [
    {
        category: 'pads_supplies',
        label: 'Need Pads / Supplies',
        body: 'Hi! Could we please restock sanitary pads / period supplies soon?',
    },
    {
        category: 'pain_comfort',
        label: 'Cramps / Comfort',
        body: 'Not feeling 100% today with cramps — could use some rest or warm comfort.',
    },
    {
        category: 'school_emergency',
        label: 'School Assistance',
        body: 'Having an unexpected period moment at school and could use assistance.',
    },
    {
        category: 'talk_question',
        label: 'Can We Talk?',
        body: 'I have a menstrual health question I would love to talk through when convenient.',
    },
    {
        category: 'clinic_help',
        label: 'Health Checkup',
        body: 'I think it might help for me to visit a nurse or clinic soon.',
    },
];

const PARENT_CHECK_INS = [
    'Checking in — do you have enough sanitary pads and school supplies for this week?',
    'How are you feeling today? Let me know if you need anything at all 💜',
    'So proud of your learning milestones on Mwezi! Always here whenever you want to chat.',
];

export default function FamilyConnectIndex({
    threads = [],
    activeThread = null,
    messages = [],
    shareableResources = [],
}) {
    const { auth, flash } = usePage().props;
    const isParentRole = auth?.user?.role === 'trusted_contact';
    const [showResourceDrawer, setShowResourceDrawer] = useState(false);
    const [busyAction, setBusyAction] = useState(false);
    const bottomRef = useRef(null);

    const form = useForm({
        trusted_connection_id: activeThread?.connection_id || '',
        message_type: 'text',
        request_category: '',
        shared_resource_id: '',
        body: '',
    });

    useEffect(() => {
        if (activeThread?.connection_id) {
            form.setData('trusted_connection_id', activeThread.connection_id);
        }
    }, [activeThread?.connection_id]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const switchThread = (connId) => {
        router.get(route('family-connect.index'), { connection: connId }, { preserveState: false });
    };

    const handleSendText = (e) => {
        e.preventDefault();
        if (!activeThread || !form.data.body.trim()) return;
        form.transform((d) => ({
            ...d,
            trusted_connection_id: activeThread.connection_id,
            message_type: 'text',
            request_category: null,
            shared_resource_id: null,
        }));
        form.post(route('family-connect.send'), {
            preserveScroll: true,
            onSuccess: () => form.reset('body'),
        });
    };

    const sendStructuredPayload = (payload) => {
        if (!activeThread || busyAction) return;
        setBusyAction(true);
        router.post(
            route('family-connect.send'),
            {
                trusted_connection_id: activeThread.connection_id,
                ...payload,
            },
            {
                preserveScroll: true,
                onSuccess: () => setShowResourceDrawer(false),
                onFinish: () => setBusyAction(false),
            }
        );
    };

    const updateRequestStatus = (msgId, status, replyNote) => {
        if (busyAction) return;
        setBusyAction(true);
        router.patch(
            route('family-connect.status', msgId),
            {
                request_status: status,
                reply_note: replyNote,
            },
            {
                preserveScroll: true,
                onFinish: () => setBusyAction(false),
            }
        );
    };

    return (
        <MobileAppLayout
            title="Family Connect"
            subtitle={activeThread ? `Connected with ${activeThread.partner_name}` : 'Parent–Child Support & Messaging'}
            backUrl={!isParentRole ? '/dashboard' : null}
        >
            <Head title="Family Connect - Mwezi" />

            <div className="space-y-3.5 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* EMPTY STATE WHEN NO LINKED FAMILY MEMBERS */}
                {threads.length === 0 ? (
                    <div className="bg-white/85 backdrop-blur-xl rounded-[26px] p-6 text-center border border-white space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center mx-auto">
                            <MessageCircle className="w-6 h-6" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-sm font-bold text-[#2D2638]">No Family Connections Linked Yet</h2>
                            <p className="text-xs text-[#6E637C] leading-relaxed">
                                {isParentRole
                                    ? 'Create an under-15 account for your child or link an existing share code in the Manage tab to start messaging, sharing guides, and receiving discreet support requests.'
                                    : 'Invite a trusted parent or guardian from your Trusted Circle to request pads discreetly, receive encouraging check-ins, and explore health guides together.'}
                            </p>
                        </div>
                        <Link
                            href={isParentRole ? '/trusted-circle/companion' : '/trusted-circle'}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                        >
                            <span>{isParentRole ? 'Manage Children' : 'Open Trusted Circle'}</span>
                            <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>
                ) : (
                    <>
                        {/* 1. THREAD SWITCHER PILLS */}
                        {threads.length > 1 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                {threads.map((t) => {
                                    const active = activeThread?.connection_id === t.connection_id;
                                    return (
                                        <button
                                            key={t.connection_id}
                                            type="button"
                                            onClick={() => switchThread(t.connection_id)}
                                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition shrink-0 ${
                                                active
                                                    ? 'bg-[#7C3AED] text-white shadow-2xs'
                                                    : 'bg-white/80 text-[#5E546B] border border-white hover:bg-white'
                                            }`}
                                        >
                                            <span>{t.partner_name}</span>
                                            {t.unread_count > 0 && (
                                                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9.5px]">
                                                    {t.unread_count}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* 2. QUICK SUPPORT REQUESTS (DAUGHTER) OR CHECK-INS + SHARE GUIDE (PARENT) */}
                        {activeThread && (
                            <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-3.5 border border-white space-y-2.5">
                                {activeThread.is_parent_side ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                                                1-Tap Support Check-Ins &amp; Shared Guides
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setShowResourceDrawer(true)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-[10.5px] font-bold transition"
                                            >
                                                <Share2 className="w-3 h-3" />
                                                <span>Share a Guide</span>
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                            {PARENT_CHECK_INS.map((text, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    disabled={busyAction}
                                                    onClick={() => sendStructuredPayload({ message_type: 'check_in', body: text })}
                                                    className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-purple-50 border border-slate-200/80 text-[11px] font-medium text-[#3C334B] whitespace-nowrap shrink-0 transition"
                                                >
                                                    {idx === 0 ? '✓ Pad & Supply Check-In' : idx === 1 ? '💜 Wellbeing Check-In' : '🌟 Celebrate Progress'}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-600">
                                                1-Tap Discreet Support Request
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setShowResourceDrawer(true)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 text-[10.5px] font-bold"
                                            >
                                                <Share2 className="w-3 h-3" />
                                                <span>Share Guide</span>
                                            </button>
                                        </div>
                                        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                            {DAUGHTER_SUPPORT_REQUESTS.map((item) => (
                                                <button
                                                    key={item.category}
                                                    type="button"
                                                    disabled={busyAction}
                                                    onClick={() =>
                                                        sendStructuredPayload({
                                                            message_type: 'support_request',
                                                            request_category: item.category,
                                                            body: item.body,
                                                        })
                                                    }
                                                    className="px-3 py-1.5 rounded-full bg-rose-50/80 hover:bg-rose-100 border border-rose-200/70 text-[11px] font-semibold text-rose-800 whitespace-nowrap shrink-0 transition"
                                                >
                                                    {item.label}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* 3. ENCRYPTED MESSAGE STREAM */}
                        <div className="bg-white/80 backdrop-blur-xl rounded-[26px] p-4 border border-white min-h-[300px] max-h-[430px] overflow-y-auto space-y-3 hide-scrollbar">
                            <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#8A7F99] pb-1">
                                <Lock className="w-3 h-3 text-[#7C3AED]" />
                                <span>Encrypted family messages · Private diary logs are never shared here</span>
                            </div>

                            {messages.length === 0 ? (
                                <div className="py-10 text-center space-y-1.5">
                                    <HeartHandshake className="w-7 h-7 text-[#C2B9CE] mx-auto" />
                                    <p className="text-xs font-semibold text-[#2D2638]">Start a supportive conversation</p>
                                    <p className="text-[11px] text-[#8A7F99] max-w-xs mx-auto">
                                        Use the 1-tap buttons above or send a private message below.
                                    </p>
                                </div>
                            ) : (
                                messages.map((msg) => {
                                    const isSupportReq = msg.message_type === 'support_request';
                                    const isResource = Boolean(msg.shared_resource);

                                    return (
                                        <div
                                            key={msg.id}
                                            className={`flex flex-col ${msg.is_mine ? 'items-end' : 'items-start'}`}
                                        >
                                            <div
                                                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs space-y-2 shadow-2xs ${
                                                    isSupportReq
                                                        ? 'bg-gradient-to-br from-rose-50 to-purple-50 border border-rose-200 text-[#2D2638]'
                                                        : msg.is_mine
                                                            ? 'bg-[#7C3AED] text-white rounded-br-md'
                                                            : 'bg-white border border-slate-100 text-[#2D2638] rounded-bl-md'
                                                }`}
                                            >
                                                {isSupportReq && (
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold uppercase">
                                                            {(msg.request_category || 'Support Request').replace(/_/g, ' ')}
                                                        </span>
                                                        <span
                                                            className={`text-[10px] font-bold capitalize ${
                                                                msg.request_status === 'fulfilled'
                                                                    ? 'text-emerald-700'
                                                                    : msg.request_status === 'acknowledged'
                                                                        ? 'text-[#6D28D9]'
                                                                        : 'text-amber-700'
                                                            }`}
                                                        >
                                                            {msg.request_status === 'fulfilled'
                                                                ? '✓ Sorted'
                                                                : msg.request_status === 'acknowledged'
                                                                    ? 'On It'
                                                                    : 'Pending'}
                                                        </span>
                                                    </div>
                                                )}

                                                <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>

                                                {isResource && (
                                                    <Link
                                                        href={`/learn/article/${msg.shared_resource.slug}`}
                                                        className={`block p-2.5 rounded-xl border transition ${
                                                            msg.is_mine
                                                                ? 'bg-white/15 border-white/25 text-white hover:bg-white/25'
                                                                : 'bg-purple-50/80 border-purple-100 text-[#2D2638] hover:bg-purple-100/70'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="text-[10px] font-bold uppercase opacity-85 flex items-center gap-1">
                                                                <BookOpen className="w-3 h-3" />
                                                                <span>Shared Mwezi Guide</span>
                                                            </span>
                                                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                                        </div>
                                                        <p className="font-bold text-xs mt-0.5 line-clamp-1">
                                                            {msg.shared_resource.title}
                                                        </p>
                                                    </Link>
                                                )}

                                                {/* Parent action buttons on incoming support request */}
                                                {isSupportReq && activeThread?.is_parent_side && msg.request_status !== 'fulfilled' && (
                                                    <div className="flex items-center gap-1.5 pt-1">
                                                        {msg.request_status === 'pending' && (
                                                            <button
                                                                type="button"
                                                                disabled={busyAction}
                                                                onClick={() => updateRequestStatus(msg.id, 'acknowledged', "I saw your request — on it! 👍")}
                                                                className="flex-1 py-1.5 px-2.5 rounded-full bg-white border border-purple-200 text-[#6D28D9] text-[10.5px] font-bold"
                                                            >
                                                                On It 👍
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            disabled={busyAction}
                                                            onClick={() => updateRequestStatus(msg.id, 'fulfilled', 'All sorted for you! ❤️')}
                                                            className="flex-1 py-1.5 px-2.5 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold"
                                                        >
                                                            Mark Sorted ✓
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                            <span className="text-[9.5px] text-[#8A7F99] mt-0.5 px-1">
                                                {msg.is_mine ? 'You' : msg.sender_name} · {msg.created_at_human}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                            <div ref={bottomRef} />
                        </div>

                        {/* 4. DIRECT MESSAGE COMPOSER */}
                        {activeThread && (
                            <form onSubmit={handleSendText} className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={form.data.body}
                                    onChange={(e) => form.setData('body', e.target.value)}
                                    placeholder={`Message ${activeThread.partner_name}...`}
                                    className="flex-1 min-w-0 px-4 py-3 rounded-full bg-white/90 border border-white text-xs text-[#2D2638] placeholder:text-[#9B90AB] focus:outline-none focus:ring-2 focus:ring-purple-200 shadow-2xs"
                                />
                                <button
                                    type="submit"
                                    disabled={form.processing || !form.data.body.trim()}
                                    className="w-11 h-11 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white flex items-center justify-center shrink-0 shadow-xs disabled:opacity-50 transition active:scale-95"
                                    aria-label="Send Message"
                                >
                                    <Send className="w-4 h-4" />
                                </button>
                            </form>
                        )}
                    </>
                )}
            </div>

            {/* SHARE EDUCATIONAL RESOURCE MODAL */}
            {showResourceDrawer && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D2638]/40 backdrop-blur-xs p-0 sm:p-4">
                    <div className="bg-white w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 max-h-[80dvh] flex flex-col space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div>
                                <h3 className="text-sm font-bold text-[#2D2638]">Share an Educational Guide</h3>
                                <p className="text-[11px] text-[#7A6F8A]">Send directly into your chat with {activeThread?.partner_name}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowResourceDrawer(false)}
                                className="p-1.5 rounded-full hover:bg-slate-100 text-[#5E546B]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 hide-scrollbar">
                            {shareableResources.map((res) => (
                                <div
                                    key={res.id}
                                    className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2.5"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#2D2638] truncate">{res.title}</p>
                                        <p className="text-[10.5px] text-[#7A6F8A] line-clamp-1">{res.summary}</p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() =>
                                            sendStructuredPayload({
                                                message_type: 'shared_resource',
                                                shared_resource_id: res.id,
                                                body: `Shared a helpful Mwezi guide: "${res.title}"`,
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-full bg-[#7C3AED] text-white text-[11px] font-bold shrink-0"
                                    >
                                        Send
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}
