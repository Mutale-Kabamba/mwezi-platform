import React, { useState, useRef, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import ImageLightboxModal from '@/Components/ImageLightboxModal';
import { enablePushNotifications, isPushSupported } from '@/utils/pushNotifications';
import {
    Bell,
    BookOpen,
    CheckCircle2,
    ChevronRight,
    HeartHandshake,
    Image as ImageIcon,
    Lock,
    MessageCircle,
    Send,
    Share2,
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
    {
        short: '✓ Pad & Supply Check-In',
        body: 'Checking in — do you have enough sanitary pads and school supplies for this week?',
    },
    {
        short: '💜 Wellbeing Check-In',
        body: 'How are you feeling today? Let me know if you need anything at all 💜',
    },
    {
        short: '🌟 Celebrate Progress',
        body: 'So proud of your learning milestones on Mwezi! Always here whenever you want to chat.',
    },
];

function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

export default function FamilyConnectIndex({
    threads = [],
    activeThread = null,
    messages: initialMessages = [],
    shareableResources = [],
}) {
    const { auth, flash } = usePage().props;
    const isParentRole = auth?.user?.role === 'trusted_contact';

    const [liveMessages, setLiveMessages] = useState(initialMessages);
    const [draftText, setDraftText] = useState('');
    const [mediaFile, setMediaFile] = useState(null);
    const [mediaPreview, setMediaPreview] = useState(null);
    const [showResourceDrawer, setShowResourceDrawer] = useState(false);
    const [busySend, setBusySend] = useState(false);
    const [busyStatusId, setBusyStatusId] = useState(null);
    const [replyDrafts, setReplyDrafts] = useState({});
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [partnerTypingName, setPartnerTypingName] = useState(activeThread?.partner_name || 'Family member');
    const [lightboxImage, setLightboxImage] = useState(null);
    const [pushStatus, setPushStatus] = useState(() => {
        if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
        return Notification.permission;
    });

    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);
    const lastTypingPingRef = useRef(0);
    const stopTypingTimeoutRef = useRef(null);

    useEffect(() => {
        setLiveMessages(initialMessages);
    }, [initialMessages, activeThread?.connection_id]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [liveMessages.length, partnerTyping]);

    useEffect(() => {
        return () => {
            if (mediaPreview?.url) {
                URL.revokeObjectURL(mediaPreview.url);
            }
        };
    }, [mediaPreview]);

    // REALTIME DELTA SYNC (New messages, inline request responses & live typing bubble — 0 reloads!)
    useEffect(() => {
        if (!activeThread?.connection_id) return;

        let cancelled = false;
        const connId = activeThread.connection_id;

        const poll = async () => {
            if (cancelled || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
                return;
            }
            try {
                const lastId = liveMessages.reduce((max, m) => Math.max(max, Number(m.id) || 0), 0);
                const res = await fetch(
                    `/family-connect/sync?connection=${connId}&after_id=${lastId}`,
                    {
                        headers: {
                            Accept: 'application/json',
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                    }
                );
                if (!res.ok || cancelled) return;
                const data = await res.json();
                if (cancelled) return;

                setPartnerTyping(Boolean(data.partner_typing));
                if (data.partner_name) {
                    setPartnerTypingName(data.partner_name);
                }

                if (
                    (Array.isArray(data.new_messages) && data.new_messages.length > 0) ||
                    (Array.isArray(data.updated_requests) && data.updated_requests.length > 0)
                ) {
                    setLiveMessages((prev) => {
                        const existingIds = new Set(prev.map((m) => Number(m.id)));
                        const updatesMap = new Map(
                            (data.updated_requests || []).map((u) => [Number(u.id), u])
                        );

                        const updatedExisting = prev.map((msg) => {
                            const upd = updatesMap.get(Number(msg.id));
                            if (!upd) return msg;
                            if (
                                msg.request_status === upd.request_status &&
                                msg.response_note === upd.response_note
                            ) {
                                return msg;
                            }
                            return {
                                ...msg,
                                request_status: upd.request_status,
                                response_note: upd.response_note,
                                responded_at: upd.responded_at,
                                responded_at_human: upd.responded_at_human,
                                responder_name: upd.responder_name,
                            };
                        });

                        const freshToAdd = (data.new_messages || []).filter(
                            (m) => !existingIds.has(Number(m.id))
                        );

                        return freshToAdd.length > 0
                            ? [...updatedExisting, ...freshToAdd]
                            : updatedExisting;
                    });
                }
            } catch {
                // ignore transient offline errors
            }
        };

        const interval = setInterval(poll, 1600);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [activeThread?.connection_id, liveMessages]);

    const notifyTyping = (isTyping) => {
        if (!activeThread?.connection_id) return;
        const now = Date.now();
        if (isTyping && now - lastTypingPingRef.current < 2200) {
            return;
        }
        lastTypingPingRef.current = now;

        fetch('/family-connect/typing', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({
                trusted_connection_id: activeThread.connection_id,
                is_typing: isTyping,
            }),
        }).catch(() => {});
    };

    const handleDraftChange = (e) => {
        const val = e.target.value;
        setDraftText(val);

        if (val.trim().length > 0) {
            notifyTyping(true);
            clearTimeout(stopTypingTimeoutRef.current);
            stopTypingTimeoutRef.current = setTimeout(() => notifyTyping(false), 3200);
        } else {
            clearTimeout(stopTypingTimeoutRef.current);
            notifyTyping(false);
        }
    };

    const clearMediaSelection = () => {
        if (mediaPreview?.url) {
            URL.revokeObjectURL(mediaPreview.url);
        }
        setMediaFile(null);
        setMediaPreview(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handlePickMedia = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (mediaPreview?.url) {
            URL.revokeObjectURL(mediaPreview.url);
        }
        setMediaFile(file);
        setMediaPreview({
            url: URL.createObjectURL(file),
            type: file.type.startsWith('video/') ? 'video' : 'image',
            name: file.name,
        });
    };

    const postMessageAjax = async ({
        messageType = 'text',
        body = '',
        requestCategory = null,
        sharedResourceId = null,
        file = null,
    }) => {
        if (!activeThread || busySend) return;
        setBusySend(true);

        try {
            const fd = new FormData();
            fd.append('trusted_connection_id', String(activeThread.connection_id));
            fd.append('message_type', messageType);
            if (body) fd.append('body', body);
            if (requestCategory) fd.append('request_category', requestCategory);
            if (sharedResourceId) fd.append('shared_resource_id', String(sharedResourceId));
            if (file) fd.append('media', file);

            const res = await fetch(route('family-connect.send'), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: fd,
            });

            if (res.ok) {
                const data = await res.json();
                if (data?.message) {
                    setLiveMessages((prev) =>
                        prev.some((m) => Number(m.id) === Number(data.message.id))
                            ? prev
                            : [...prev, data.message]
                    );
                }
                setDraftText('');
                clearMediaSelection();
                setShowResourceDrawer(false);
            }
        } finally {
            setBusySend(false);
        }
    };

    const handleSendComposer = (e) => {
        e.preventDefault();
        if (!draftText.trim() && !mediaFile) return;
        clearTimeout(stopTypingTimeoutRef.current);
        postMessageAjax({
            messageType: 'text',
            body: draftText.trim(),
            file: mediaFile,
        });
    };

    // INLINE RESPONSE FOR RESPECTIVE SUPPORT REQUEST (No separate message created!)
    const respondInlineToRequest = async (msgId, status, explicitNote = null) => {
        if (busyStatusId) return;
        setBusyStatusId(msgId);
        const noteToUse =
            explicitNote !== null
                ? explicitNote
                : (replyDrafts[msgId] || '').trim() ||
                  (status === 'fulfilled' ? 'Sorted for you! ❤️' : 'On it — taking care of this! 👍');

        try {
            const res = await fetch(route('family-connect.status', msgId), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    request_status: status,
                    reply_note: noteToUse,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data?.message) {
                    setLiveMessages((prev) =>
                        prev.map((m) => (Number(m.id) === Number(msgId) ? data.message : m))
                    );
                }
                setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
            }
        } finally {
            setBusyStatusId(null);
        }
    };

    const switchThread = (connId) => {
        router.get(
            route('family-connect.index'),
            { connection: connId },
            { preserveScroll: false, only: ['threads', 'activeThread', 'messages'] }
        );
    };

    const handleEnablePush = async () => {
        const res = await enablePushNotifications();
        if (res.ok) {
            setPushStatus('granted');
        } else if (typeof Notification !== 'undefined') {
            setPushStatus(Notification.permission);
        }
    };

    return (
        <MobileAppLayout
            title="Family Connect"
            subtitle={activeThread ? `Connected with ${activeThread.partner_name}` : 'Parent–Child Support & Messaging'}
            backUrl={!isParentRole ? '/dashboard' : null}
        >
            <Head title="Family Connect - Mwezi" />

            <div className="space-y-3 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* PUSH NOTIFICATION OPT-IN PILL (If browser supports notifications & not yet enabled) */}
                {isPushSupported() && pushStatus === 'default' && threads.length > 0 && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-purple-50/90 border border-purple-200/70">
                        <div className="flex items-center gap-2 min-w-0">
                            <Bell className="w-4 h-4 text-[#7C3AED] shrink-0" />
                            <span className="text-[11px] font-medium text-[#2D2638] truncate">
                                Get instant alerts when messages arrive
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleEnablePush}
                            className="px-3 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[10.5px] font-bold shrink-0 transition"
                        >
                            Enable Alerts
                        </button>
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
                                    ? 'Create an account for a child aged 15 & below or link a share code in Manage to start messaging, sharing guides, and receiving discreet support requests.'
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

                        {/* 2. 1-TAP SUPPORT & COMPACT FIXED SHARE GUIDE BUTTON */}
                        {activeThread && (
                            <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-3.5 border border-white space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span
                                        className={`text-[10.5px] font-extrabold uppercase tracking-wider truncate ${
                                            activeThread.is_parent_side ? 'text-[#7C3AED]' : 'text-rose-600'
                                        }`}
                                    >
                                        {activeThread.is_parent_side ? '1-Tap Check-Ins' : '1-Tap Support Request'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowResourceDrawer(true)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F3E8FF] hover:bg-purple-100 text-[#6D28D9] text-[10.5px] font-bold shrink-0 whitespace-nowrap transition active:scale-95"
                                    >
                                        <BookOpen className="w-3 h-3 shrink-0" />
                                        <span>Share a Guide</span>
                                    </button>
                                </div>

                                {activeThread.is_parent_side ? (
                                    <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                        {PARENT_CHECK_INS.map((item, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                disabled={busySend}
                                                onClick={() =>
                                                    postMessageAjax({ messageType: 'check_in', body: item.body })
                                                }
                                                className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-purple-50 border border-slate-200/80 text-[11px] font-medium text-[#3C334B] whitespace-nowrap shrink-0 transition"
                                            >
                                                {item.short}
                                            </button>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                                        {DAUGHTER_SUPPORT_REQUESTS.map((item) => (
                                            <button
                                                key={item.category}
                                                type="button"
                                                disabled={busySend}
                                                onClick={() =>
                                                    postMessageAjax({
                                                        messageType: 'support_request',
                                                        requestCategory: item.category,
                                                        body: item.body,
                                                    })
                                                }
                                                className="px-3 py-1.5 rounded-full bg-rose-50/80 hover:bg-rose-100 border border-rose-200/70 text-[11px] font-semibold text-rose-800 whitespace-nowrap shrink-0 transition"
                                            >
                                                {item.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 3. REALTIME ENCRYPTED MESSAGE STREAM + LIVE TYPING BUBBLE */}
                        <div className="bg-white/80 backdrop-blur-xl rounded-[26px] p-4 border border-white min-h-[290px] max-h-[420px] overflow-y-auto space-y-3 hide-scrollbar">
                            <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#8A7F99] pb-1">
                                <Lock className="w-3 h-3 text-[#7C3AED]" />
                                <span>Live encrypted family chat · Private diary logs stay hidden</span>
                            </div>

                            {liveMessages.length === 0 ? (
                                <div className="py-10 text-center space-y-1.5">
                                    <HeartHandshake className="w-7 h-7 text-[#C2B9CE] mx-auto" />
                                    <p className="text-xs font-semibold text-[#2D2638]">Start a supportive conversation</p>
                                    <p className="text-[11px] text-[#8A7F99] max-w-xs mx-auto">
                                        Use the 1-tap chips above, share a photo, or send a private message below.
                                    </p>
                                </div>
                            ) : (
                                liveMessages.map((msg) => {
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
                                                        ? 'w-full bg-gradient-to-br from-rose-50 to-purple-50 border border-rose-200 text-[#2D2638]'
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
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                msg.request_status === 'fulfilled'
                                                                    ? 'bg-emerald-100 text-emerald-800'
                                                                    : msg.request_status === 'acknowledged'
                                                                        ? 'bg-purple-100 text-[#6D28D9]'
                                                                        : 'bg-amber-100 text-amber-800'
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

                                                {/* Attached Photo / Video */}
                                                {msg.media_url && (
                                                    <div className="rounded-xl overflow-hidden bg-black/5">
                                                        {msg.media_type === 'video' ? (
                                                            <video
                                                                controls
                                                                playsInline
                                                                preload="metadata"
                                                                src={msg.media_url}
                                                                className="w-full max-h-56 bg-slate-900 rounded-xl"
                                                            />
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setLightboxImage({
                                                                        src: msg.media_url,
                                                                        caption: msg.body || 'Shared photo',
                                                                    })
                                                                }
                                                                className="block w-full text-left focus:outline-none"
                                                            >
                                                                <img
                                                                    src={msg.media_url}
                                                                    alt="Attachment"
                                                                    className="w-full max-h-56 object-cover rounded-xl hover:opacity-95 transition cursor-zoom-in"
                                                                />
                                                            </button>
                                                        )}
                                                    </div>
                                                )}

                                                {msg.body && (
                                                    <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>
                                                )}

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

                                                {/* INLINE RESPONSE DISPLAYED DIRECTLY ON THE RESPECTIVE SUPPORT REQUEST */}
                                                {isSupportReq && msg.response_note && (
                                                    <div className="rounded-xl bg-white/90 border border-purple-200/80 px-3 py-2 space-y-0.5">
                                                        <div className="flex items-center justify-between text-[10px] text-[#6D28D9] font-bold">
                                                            <span>
                                                                {msg.responder_name || 'Parent'}&apos;s Response
                                                            </span>
                                                            {msg.responded_at_human && (
                                                                <span className="text-[#8A7F99] font-normal">
                                                                    {msg.responded_at_human}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11.5px] text-[#2D2638] font-medium leading-snug">
                                                            {msg.response_note}
                                                        </p>
                                                    </div>
                                                )}

                                                {/* PARENT INLINE REPLY CONTROLS FOR THIS SPECIFIC REQUEST */}
                                                {isSupportReq && activeThread?.is_parent_side && msg.request_status !== 'fulfilled' && (
                                                    <div className="pt-1.5 border-t border-rose-200/50 space-y-2">
                                                        <div className="flex items-center gap-1.5">
                                                            <input
                                                                type="text"
                                                                value={replyDrafts[msg.id] || ''}
                                                                onChange={(e) =>
                                                                    setReplyDrafts((prev) => ({
                                                                        ...prev,
                                                                        [msg.id]: e.target.value,
                                                                    }))
                                                                }
                                                                placeholder="Write a reply to this request..."
                                                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white border border-purple-200 text-[11px] text-[#2D2638] placeholder:text-[#9B90AB]"
                                                            />
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            {msg.request_status === 'pending' && (
                                                                <button
                                                                    type="button"
                                                                    disabled={busyStatusId === msg.id}
                                                                    onClick={() => respondInlineToRequest(msg.id, 'acknowledged')}
                                                                    className="flex-1 py-1.5 px-2.5 rounded-full bg-white border border-purple-200 text-[#6D28D9] text-[10.5px] font-bold hover:bg-purple-50 transition"
                                                                >
                                                                    On It 👍
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                disabled={busyStatusId === msg.id}
                                                                onClick={() => respondInlineToRequest(msg.id, 'fulfilled')}
                                                                className="flex-1 py-1.5 px-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[10.5px] font-bold transition"
                                                            >
                                                                Reply &amp; Mark Sorted ✓
                                                            </button>
                                                        </div>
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

                            {/* LIVE ANIMATED TYPING BUBBLE */}
                            {partnerTyping && (
                                <div className="flex items-center gap-2 animate-fadeIn">
                                    <div className="px-3.5 py-2 rounded-2xl rounded-bl-md bg-white border border-purple-100 shadow-2xs inline-flex items-center gap-2">
                                        <div className="flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:-0.3s]" />
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce [animation-delay:-0.15s]" />
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED] animate-bounce" />
                                        </div>
                                        <span className="text-[10.5px] text-[#6E637C] font-medium">
                                            {partnerTypingName} is typing…
                                        </span>
                                    </div>
                                </div>
                            )}

                            <div ref={bottomRef} />
                        </div>

                        {/* 4. LIVE MEDIA PREVIEW STRIP (Before sending) */}
                        {mediaPreview && (
                            <div className="bg-white/90 rounded-2xl p-2.5 border border-purple-100 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {mediaPreview.type === 'video' ? (
                                        <video
                                            src={mediaPreview.url}
                                            className="w-12 h-12 rounded-xl object-cover bg-slate-900 shrink-0"
                                        />
                                    ) : (
                                        <img
                                            src={mediaPreview.url}
                                            alt="Selected attachment"
                                            className="w-12 h-12 rounded-xl object-cover shrink-0"
                                        />
                                    )}
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#2D2638] truncate">{mediaPreview.name}</p>
                                        <p className="text-[10px] text-[#7C3AED] font-medium capitalize">
                                            Ready to send {mediaPreview.type}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={clearMediaSelection}
                                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#5E546B] shrink-0"
                                    aria-label="Remove attachment"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}

                        {/* 5. COMPOSER WITH MEDIA UPLOAD BUTTON */}
                        {activeThread && (
                            <form onSubmit={handleSendComposer} className="flex items-center gap-2">
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*,video/mp4,video/webm,video/quicktime"
                                    onChange={handlePickMedia}
                                    className="hidden"
                                />
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="w-11 h-11 rounded-full bg-white/90 hover:bg-white border border-white text-[#7C3AED] flex items-center justify-center shrink-0 shadow-2xs transition active:scale-95"
                                    title="Attach photo or video"
                                    aria-label="Attach photo or video"
                                >
                                    <ImageIcon className="w-4 h-4" />
                                </button>

                                <input
                                    type="text"
                                    value={draftText}
                                    onChange={handleDraftChange}
                                    placeholder={`Message ${activeThread.partner_name}...`}
                                    className="flex-1 min-w-0 px-4 py-3 rounded-full bg-white/90 border border-white text-xs text-[#2D2638] placeholder:text-[#9B90AB] focus:outline-none focus:ring-2 focus:ring-purple-200 shadow-2xs"
                                />

                                <button
                                    type="submit"
                                    disabled={busySend || (!draftText.trim() && !mediaFile)}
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
                                        disabled={busySend}
                                        onClick={() =>
                                            postMessageAjax({
                                                messageType: 'shared_resource',
                                                sharedResourceId: res.id,
                                                body: `Shared a helpful Mwezi guide: "${res.title}"`,
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold shrink-0"
                                    >
                                        Send
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* FULL-SIZE IMAGE LIGHTBOX */}
            <ImageLightboxModal
                src={lightboxImage?.src}
                caption={lightboxImage?.caption}
                onClose={() => setLightboxImage(null)}
            />
        </MobileAppLayout>
    );
}
