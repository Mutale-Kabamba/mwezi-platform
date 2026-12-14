import React, { useState, useRef, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import ImageLightboxModal from '@/Components/ImageLightboxModal';
import {
    enablePushNotifications,
    isPushSupported,
    sendTestPushAlert,
    syncAppBadgeAndNotifications,
    syncExistingPushSubscription,
} from '@/utils/pushNotifications';
import {
    ArrowLeft,
    Bell,
    BellRing,
    BookOpen,
    Camera,
    Check,
    CheckCheck,
    CheckCircle2,
    ChevronRight,
    HeartHandshake,
    Image as ImageIcon,
    Lock,
    MessageCircle,
    Plus,
    Search,
    Send,
    Sparkles,
    X,
} from 'lucide-react';

const DAUGHTER_SUPPORT_REQUESTS = [
    {
        category: 'pads_supplies',
        emoji: '🩸',
        label: 'Need Pads',
        body: 'Hi! Could we please restock sanitary pads / period supplies soon?',
    },
    {
        category: 'pain_comfort',
        emoji: '💜',
        label: 'Cramps / Comfort',
        body: 'Not feeling 100% today with cramps — could use some rest or warm comfort.',
    },
    {
        category: 'school_emergency',
        emoji: '🏫',
        label: 'School Help',
        body: 'Having an unexpected period moment at school and could use assistance.',
    },
    {
        category: 'talk_question',
        emoji: '💬',
        label: 'Can We Talk?',
        body: 'I have a menstrual health question I would love to talk through when convenient.',
    },
    {
        category: 'clinic_help',
        emoji: '🩺',
        label: 'Health Checkup',
        body: 'I think it might help for me to visit a nurse or clinic soon.',
    },
];

const PARENT_CHECK_INS = [
    {
        emoji: '📦',
        short: 'Pad & Supply Check-In',
        body: 'Checking in — do you have enough sanitary pads and school supplies for this week?',
    },
    {
        emoji: '💜',
        short: 'Wellbeing Check-In',
        body: 'How are you feeling today? Let me know if you need anything at all 💜',
    },
    {
        emoji: '🌟',
        short: 'Celebrate Progress',
        body: 'So proud of your learning milestones on Mwezi! Always here whenever you want to chat.',
    },
];

function getCsrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

function ReadReceiptTicks({ readAt }) {
    if (readAt) {
        return <CheckCheck className="w-3.5 h-3.5 text-[#0284C7] shrink-0 inline-block" strokeWidth={2.4} />;
    }
    return <Check className="w-3.5 h-3.5 text-[#7A6F8A] shrink-0 inline-block" strokeWidth={2.2} />;
}

export default function FamilyConnectIndex({
    threads = [],
    activeThread = null,
    hasExplicitThread = false,
    messages: initialMessages = [],
    shareableResources = [],
}) {
    const { auth, flash } = usePage().props;
    const isParentRole = auth?.user?.role === 'trusted_contact';

    // Show WhatsApp Chats List first when user has multiple connections and didn't deep-link into one
    const [viewMode, setViewMode] = useState(() => {
        if (threads.length > 1 && !hasExplicitThread) {
            return 'list';
        }
        return 'chat';
    });

    const [searchQuery, setSearchQuery] = useState('');
    const [liveMessages, setLiveMessages] = useState(initialMessages);
    const [draftText, setDraftText] = useState('');
    const [mediaFile, setMediaFile] = useState(null);
    const [mediaPreview, setMediaPreview] = useState(null);
    const [showPlusTray, setShowPlusTray] = useState(false);
    const [showResourceDrawer, setShowResourceDrawer] = useState(false);
    const [busySend, setBusySend] = useState(false);
    const [busyStatusId, setBusyStatusId] = useState(null);
    const [replyDrafts, setReplyDrafts] = useState({});
    const [expandedReplyId, setExpandedReplyId] = useState(null);
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [partnerTypingName, setPartnerTypingName] = useState(activeThread?.partner_name || 'Family member');
    const [lightboxImage, setLightboxImage] = useState(null);
    const [pushBannerFeedback, setPushBannerFeedback] = useState('');
    const [pushStatus, setPushStatus] = useState(() => {
        if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
        return Notification.permission;
    });

    const scrollContainerRef = useRef(null);
    const bottomRef = useRef(null);
    const fileInputRef = useRef(null);
    const inputRef = useRef(null);
    const lastTypingPingRef = useRef(0);
    const stopTypingTimeoutRef = useRef(null);

    useEffect(() => {
        setLiveMessages(initialMessages);
    }, [initialMessages, activeThread?.connection_id]);

    // Check real device PushManager subscription state (catches iOS Safari 'needs_gesture' state!)
    useEffect(() => {
        if (!auth?.user?.id) return;
        let active = true;
        syncExistingPushSubscription(auth.user.id, false, auth?.vapidPublicKey).then((state) => {
            if (!active) return;
            setPushStatus(state);
        });
        return () => {
            active = false;
        };
    }, [auth?.user?.id, auth?.vapidPublicKey]);

    // Immediately clear installed PWA Home Screen number badge & OS tray notifications when reading chat
    useEffect(() => {
        if (viewMode !== 'chat' || !activeThread?.connection_id) return;

        const otherThreadsUnread = threads
            .filter((t) => t.connection_id !== activeThread.connection_id)
            .reduce((sum, t) => sum + (Number(t.unread_count) || 0), 0);
        const groupTag = `family-conn-${activeThread.connection_id}`;

        syncAppBadgeAndNotifications(otherThreadsUnread, groupTag);

        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                syncAppBadgeAndNotifications(otherThreadsUnread, groupTag);
            }
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => document.removeEventListener('visibilitychange', onVisible);
    }, [viewMode, activeThread?.connection_id, threads]);

    useEffect(() => {
        if (hasExplicitThread) {
            setViewMode('chat');
        }
    }, [hasExplicitThread, activeThread?.connection_id]);

    useEffect(() => {
        if (viewMode !== 'chat') return;
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [liveMessages.length, partnerTyping, viewMode]);

    useEffect(() => {
        return () => {
            if (mediaPreview?.url) {
                URL.revokeObjectURL(mediaPreview.url);
            }
        };
    }, [mediaPreview]);

    // REALTIME DELTA SYNC (New messages, read ticks, inline request responses & live typing bubble — 0 reloads!)
    useEffect(() => {
        if (!activeThread?.connection_id || viewMode !== 'chat') return;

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

                const readUpToId = Number(data.read_up_to_id || 0);
                const hasNew = Array.isArray(data.new_messages) && data.new_messages.length > 0;
                const hasUpdatedReqs = Array.isArray(data.updated_requests) && data.updated_requests.length > 0;

                if (typeof data.total_unread_count === 'number') {
                    syncAppBadgeAndNotifications(data.total_unread_count, `family-conn-${connId}`);
                }

                if (hasNew || hasUpdatedReqs || readUpToId > 0) {
                    setLiveMessages((prev) => {
                        const existingIds = new Set(prev.map((m) => Number(m.id)));
                        const updatesMap = new Map(
                            (data.updated_requests || []).map((u) => [Number(u.id), u])
                        );

                        let changed = false;
                        const updatedExisting = prev.map((msg) => {
                            let nextMsg = msg;

                            if (msg.is_mine && !msg.read_at && Number(msg.id) <= readUpToId) {
                                nextMsg = { ...nextMsg, read_at: new Date().toISOString() };
                                changed = true;
                            }

                            const upd = updatesMap.get(Number(msg.id));
                            if (
                                upd &&
                                (nextMsg.request_status !== upd.request_status ||
                                    nextMsg.response_note !== upd.response_note)
                            ) {
                                nextMsg = {
                                    ...nextMsg,
                                    request_status: upd.request_status,
                                    response_note: upd.response_note,
                                    responded_at: upd.responded_at,
                                    responded_at_human: upd.responded_at_human,
                                    responder_name: upd.responder_name,
                                };
                                changed = true;
                            }

                            return nextMsg;
                        });

                        const freshToAdd = (data.new_messages || []).filter(
                            (m) => !existingIds.has(Number(m.id))
                        );

                        if (freshToAdd.length > 0) {
                            return [...updatedExisting, ...freshToAdd];
                        }
                        return changed ? updatedExisting : prev;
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
    }, [activeThread?.connection_id, liveMessages, viewMode]);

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
        setShowPlusTray(false);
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
                setShowPlusTray(false);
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
                setExpandedReplyId(null);
            }
        } finally {
            setBusyStatusId(null);
        }
    };

    const openConversation = (connId) => {
        if (activeThread?.connection_id === connId) {
            setViewMode('chat');
            return;
        }
        setViewMode('chat');
        router.get(
            route('family-connect.index'),
            { connection: connId },
            { preserveScroll: false, only: ['threads', 'activeThread', 'hasExplicitThread', 'messages'] }
        );
    };

    const handleEnablePush = async () => {
        const res = await enablePushNotifications(auth?.vapidPublicKey);
        if (res.ok) {
            setPushStatus('subscribed');
            setPushBannerFeedback('Closed-app push alerts activated on this phone!');
            setTimeout(() => setPushBannerFeedback(''), 4000);
        } else if (res.message) {
            setPushBannerFeedback(res.message);
            setTimeout(() => setPushBannerFeedback(''), 5000);
        } else if (typeof Notification !== 'undefined') {
            setPushStatus(Notification.permission);
        }
    };

    const handleTestClosedPush = async () => {
        const res = await sendTestPushAlert(auth?.vapidPublicKey);
        setShowPlusTray(false);
        if (res.ok) {
            setPushStatus('subscribed');
            setPushBannerFeedback('Test push sent! Close or lock the app to verify popup & badge.');
            setTimeout(() => setPushBannerFeedback(''), 4500);
        }
    };

    // -------------------------------------------------------------------------
    // 1. EMPTY STATE (No linked family members yet)
    // -------------------------------------------------------------------------
    if (threads.length === 0) {
        return (
            <MobileAppLayout
                title="Family Connect"
                subtitle="Encrypted family messaging"
                backUrl={!isParentRole ? '/dashboard' : null}
            >
                <Head title="Family Connect - Mwezi" />
                <div className="bg-[#FEFCFF] rounded-[24px] p-6 text-center shadow-sm border border-purple-100/80 space-y-3 mt-2">
                    <div className="w-12 h-12 rounded-full bg-purple-50 text-[#7C3AED] flex items-center justify-center mx-auto">
                        <MessageCircle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-sm font-bold text-[#1F172A]">No Family Chats Yet</h2>
                        <p className="text-xs text-[#6E637C] leading-relaxed">
                            {isParentRole
                                ? 'Add a child aged 15 & below or link a share code in Manage to start private family messaging, guide sharing, and support check-ins.'
                                : 'Invite a trusted parent or guardian from your Trusted Circle to chat privately, request pads in 1 tap, and share guides.'}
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
            </MobileAppLayout>
        );
    }

    // -------------------------------------------------------------------------
    // 2. WHATSAPP-STYLE CHATS LIST VIEW (When multiple family connections exist)
    // -------------------------------------------------------------------------
    if (viewMode === 'list' || !activeThread) {
        const filteredThreads = threads.filter((t) =>
            t.partner_name.toLowerCase().includes(searchQuery.trim().toLowerCase())
        );

        return (
            <MobileAppLayout
                title="Chats"
                subtitle="Family Connect · End-to-end encrypted"
                backUrl={!isParentRole ? '/dashboard' : null}
            >
                <Head title="Family Connect Chats - Mwezi" />

                <div className="space-y-3 pb-6">
                    {/* Search Bar */}
                    <div className="relative">
                        <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search family chats..."
                            className="w-full pl-9 pr-4 py-2.5 rounded-full bg-[#FEFCFF] border border-purple-100/90 text-xs text-[#1F172A] placeholder:text-[#9B90AB] focus:outline-none focus:ring-2 focus:ring-purple-200"
                        />
                    </div>

                    {/* Push Opt-In / iOS Gesture Activation Banner */}
                    {isPushSupported() && (pushStatus === 'default' || pushStatus === 'needs_gesture') && (
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#F5EEFF] border border-purple-200/70">
                            <div className="flex items-center gap-2 min-w-0">
                                <BellRing className="w-4 h-4 text-[#7C3AED] shrink-0" />
                                <span className="text-[11px] font-medium text-[#2D2638] leading-snug">
                                    {pushStatus === 'needs_gesture'
                                        ? 'Tap once to activate closed-app alerts on this phone'
                                        : 'Turn on notifications for closed-app alerts'}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleEnablePush}
                                className="px-3 py-1 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold shrink-0"
                            >
                                {pushStatus === 'needs_gesture' ? 'Activate' : 'Turn On'}
                            </button>
                        </div>
                    )}

                    {/* WhatsApp Conversation Rows */}
                    <div className="bg-[#FEFCFF] rounded-[22px] border border-purple-100/80 divide-y divide-slate-100 overflow-hidden shadow-2xs">
                        {filteredThreads.map((t) => (
                            <button
                                key={t.connection_id}
                                type="button"
                                onClick={() => openConversation(t.connection_id)}
                                className="w-full px-3.5 py-3 flex items-center gap-3 hover:bg-purple-50/40 active:bg-purple-50/80 transition text-left"
                            >
                                {t.partner_avatar ? (
                                    <img
                                        src={t.partner_avatar}
                                        alt={t.partner_name}
                                        className="w-12 h-12 rounded-full object-cover shrink-0"
                                    />
                                ) : (
                                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] text-white font-bold text-base flex items-center justify-center shrink-0">
                                        {t.partner_name.charAt(0).toUpperCase()}
                                    </div>
                                )}

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="font-bold text-[14px] text-[#111B21] leading-snug break-words">
                                                {t.partner_name}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded-md bg-purple-50 text-[#6D28D9] text-[9.5px] font-semibold capitalize shrink-0">
                                                {t.relationship || 'Family'}
                                            </span>
                                        </div>
                                        <span
                                            className={`text-[11px] shrink-0 ${
                                                t.unread_count > 0
                                                    ? 'text-[#7C3AED] font-bold'
                                                    : 'text-[#667781]'
                                            }`}
                                        >
                                            {t.last_message_time}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 mt-0.5">
                                        <div className="flex items-center gap-1 min-w-0 text-[12px] text-[#667781]">
                                            {t.last_message_is_mine && (
                                                <ReadReceiptTicks readAt={t.last_message_read} />
                                            )}
                                            <span className="truncate">{t.last_message_preview}</span>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            {t.pending_requests_count > 0 && (
                                                <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9.5px] font-bold">
                                                    {t.pending_requests_count} req
                                                </span>
                                            )}
                                            {t.unread_count > 0 && (
                                                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold flex items-center justify-center">
                                                    {t.unread_count}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>

                    <p className="text-[10.5px] text-center text-[#7A6F8A] flex items-center justify-center gap-1 pt-1">
                        <Lock className="w-3 h-3 text-[#7C3AED]" />
                        <span>Your family messages are end-to-end encrypted</span>
                    </p>
                </div>
            </MobileAppLayout>
        );
    }

    // -------------------------------------------------------------------------
    // 3. FULL-SCREEN WHATSAPP-STYLE CONVERSATION VIEW
    // -------------------------------------------------------------------------
    const partnerInitial = (activeThread.partner_name || 'F').charAt(0).toUpperCase();
    const relationshipLabel = activeThread.is_parent_side
        ? 'Child · Encrypted Family Chat'
        : `${activeThread.relationship || 'Parent'} · Encrypted Family Chat`;

    return (
        <MobileAppLayout fullHeight hideHeader showNav={false}>
            <Head title={`${activeThread.partner_name} · Family Connect`} />

            <div className="flex-1 min-h-0 flex flex-col bg-[#EFEAE2] relative overflow-hidden">
                {/* 1. WHATSAPP TOP HEADER BAR */}
                <header className="bg-[#FDFBFF] border-b border-black/[0.07] px-2.5 py-2 flex items-center justify-between gap-2 z-30 shrink-0 shadow-2xs">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        {threads.length > 1 ? (
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className="p-1.5 rounded-full hover:bg-slate-100 text-[#3B3054] flex items-center gap-0.5 shrink-0 active:scale-95 transition"
                                aria-label="Back to chats"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                        ) : (
                            <Link
                                href="/dashboard"
                                className="p-1.5 rounded-full hover:bg-slate-100 text-[#3B3054] flex items-center shrink-0 active:scale-95 transition"
                                aria-label="Back to home"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </Link>
                        )}

                        {activeThread.partner_avatar ? (
                            <img
                                src={activeThread.partner_avatar}
                                alt={activeThread.partner_name}
                                className="w-9 h-9 rounded-full object-cover shrink-0 border border-purple-100"
                            />
                        ) : (
                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] text-white font-bold text-sm flex items-center justify-center shrink-0">
                                {partnerInitial}
                            </div>
                        )}

                        <div className="min-w-0 flex-1 pl-0.5">
                            <div className="flex items-center gap-1.5">
                                <h1 className="font-bold text-[14.5px] text-[#111B21] leading-tight break-words">
                                    {activeThread.partner_name}
                                </h1>
                                {threads.length > 1 && (
                                    <span className="text-[10px] text-[#7C3AED] font-semibold bg-purple-50 px-1.5 py-0.2 rounded-full shrink-0">
                                        {threads.length} chats
                                    </span>
                                )}
                            </div>
                            <p
                                className={`text-[11px] leading-tight ${
                                    partnerTyping
                                        ? 'text-[#16A34A] font-semibold'
                                        : 'text-[#667781]'
                                }`}
                            >
                                {partnerTyping ? 'typing...' : relationshipLabel}
                            </p>
                        </div>
                    </div>

                    {/* Right Header Actions: Share Guide + Push Alert Bell */}
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={() => {
                                setShowPlusTray(false);
                                setShowResourceDrawer(true);
                            }}
                            title="Share an Educational Guide"
                            className="w-9 h-9 rounded-full hover:bg-purple-50 text-[#5E546B] hover:text-[#6D28D9] flex items-center justify-center transition active:scale-90"
                        >
                            <BookOpen className="w-[18px] h-[18px]" />
                        </button>

                        {isPushSupported() && (
                            <button
                                type="button"
                                onClick={pushStatus === 'subscribed' ? handleTestClosedPush : handleEnablePush}
                                title={
                                    pushStatus === 'subscribed'
                                        ? 'Push Alerts Active (Tap to send test alert)'
                                        : 'Activate Closed-App Push Notifications'
                                }
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-90 ${
                                    pushStatus === 'subscribed'
                                        ? 'text-[#16A34A] bg-emerald-50/70 hover:bg-emerald-100/70'
                                        : 'text-[#7C3AED] bg-purple-50 hover:bg-purple-100'
                                }`}
                            >
                                {pushStatus === 'subscribed' ? (
                                    <BellRing className="w-[18px] h-[18px]" />
                                ) : (
                                    <Bell className="w-[18px] h-[18px]" />
                                )}
                            </button>
                        )}
                    </div>
                </header>

                {/* OPTIONAL PUSH / FLASH FEEDBACK BANNER */}
                {(pushBannerFeedback || flash?.success) && (
                    <div className="bg-[#ECFDF5] border-b border-emerald-200/80 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-900 font-medium z-20 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="leading-snug">{pushBannerFeedback || flash?.success}</span>
                        </div>
                        {pushBannerFeedback && (
                            <button
                                type="button"
                                onClick={() => setPushBannerFeedback('')}
                                className="text-emerald-700 p-0.5"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                )}

                {isPushSupported() && (pushStatus === 'default' || pushStatus === 'needs_gesture') && (
                    <div className="bg-[#F5EEFF] border-b border-purple-200/70 px-3 py-1.5 flex items-center justify-between gap-2 z-20 shrink-0">
                        <span className="text-[11px] text-[#2D2638] font-medium leading-snug">
                            {pushStatus === 'needs_gesture'
                                ? '🔔 Tap once to finish activating closed-app alerts'
                                : '🔔 Get alerts even when Mwezi is closed'}
                        </span>
                        <button
                            type="button"
                            onClick={handleEnablePush}
                            className="px-2.5 py-0.5 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold shrink-0"
                        >
                            {pushStatus === 'needs_gesture' ? 'Activate' : 'Enable'}
                        </button>
                    </div>
                )}

                {/* 2. WHATSAPP WALLPAPER MESSAGE STREAM */}
                <div
                    ref={scrollContainerRef}
                    onClick={() => showPlusTray && setShowPlusTray(false)}
                    style={{
                        backgroundImage:
                            'radial-gradient(rgba(109, 40, 217, 0.055) 1px, transparent 1px), radial-gradient(rgba(236, 72, 153, 0.045) 1px, #EFEAE2 1px)',
                        backgroundSize: '24px 24px',
                        backgroundPosition: '0 0, 12px 12px',
                    }}
                    className="flex-1 min-h-0 overflow-y-auto px-3 py-2.5 hide-scrollbar"
                >
                    {/* WhatsApp Encryption Notice Pill */}
                    <div className="flex justify-center my-1.5">
                        <div className="max-w-[92%] px-3 py-1.5 rounded-xl bg-[#FEF9C3]/90 border border-amber-200/70 text-[#574617] text-[10.5px] text-center leading-snug shadow-2xs flex items-center justify-center gap-1.5">
                            <Lock className="w-3 h-3 shrink-0 text-[#854D0E]" />
                            <span>
                                Messages are end-to-end encrypted. Personal cycle diary notes stay private.
                            </span>
                        </div>
                    </div>

                    {liveMessages.length === 0 ? (
                        <div className="my-8 mx-auto max-w-[270px] bg-[#FEFCFF]/95 rounded-2xl p-4 text-center shadow-2xs space-y-2">
                            <HeartHandshake className="w-6 h-6 text-[#7C3AED] mx-auto" />
                            <p className="text-xs font-bold text-[#111B21]">
                                Say hello to {activeThread.partner_name} 👋
                            </p>
                            <p className="text-[11px] text-[#667781] leading-relaxed">
                                Tap <strong>+</strong> below for 1-tap support requests, check-ins, photos, or Mwezi guides.
                            </p>
                        </div>
                    ) : (
                        liveMessages.map((msg, idx) => {
                            const prevMsg = idx > 0 ? liveMessages[idx - 1] : null;
                            const showDateSeparator =
                                !prevMsg ||
                                (msg.created_date_label &&
                                    msg.created_date_label !== prevMsg.created_date_label);
                            const isSameSenderGroup =
                                !showDateSeparator &&
                                prevMsg &&
                                Boolean(prevMsg.is_mine) === Boolean(msg.is_mine);

                            const isSupportReq = msg.message_type === 'support_request';
                            const isResource = Boolean(msg.shared_resource);

                            return (
                                <React.Fragment key={msg.id}>
                                    {/* Centered WhatsApp Date Pill */}
                                    {showDateSeparator && msg.created_date_label && (
                                        <div className="flex justify-center my-2.5">
                                            <span className="px-3 py-0.5 rounded-lg bg-[#FEFCFF]/95 text-[#54656F] text-[11px] font-medium shadow-2xs border border-black/[0.04]">
                                                {msg.created_date_label}
                                            </span>
                                        </div>
                                    )}

                                    <div
                                        className={`flex ${msg.is_mine ? 'justify-end' : 'justify-start'} ${
                                            isSameSenderGroup ? 'mt-0.5' : 'mt-2'
                                        }`}
                                    >
                                        <div
                                            className={`relative max-w-[84%] px-2.5 pt-1.5 pb-1 text-[13px] shadow-[0_1px_1px_rgba(17,27,33,0.09)] ${
                                                msg.is_mine
                                                    ? `bg-[#E7DBFF] text-[#111B21] rounded-2xl ${
                                                          !isSameSenderGroup ? 'rounded-tr-xs' : ''
                                                      }`
                                                    : `bg-[#FFFFFF] text-[#111B21] rounded-2xl ${
                                                          !isSameSenderGroup ? 'rounded-tl-xs' : ''
                                                      }`
                                            } ${isSupportReq ? 'w-[84%]' : ''}`}
                                        >
                                            {/* SUPPORT REQUEST HEADER STRIP */}
                                            {isSupportReq && (
                                                <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-black/[0.06]">
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wide text-rose-700 flex items-center gap-1">
                                                        <span>🆘</span>
                                                        <span>
                                                            {(msg.request_category || 'Support Request').replace(
                                                                /_/g,
                                                                ' '
                                                            )}
                                                        </span>
                                                    </span>
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                                                            msg.request_status === 'fulfilled'
                                                                ? 'bg-emerald-100 text-emerald-800'
                                                                : msg.request_status === 'acknowledged'
                                                                    ? 'bg-purple-200/80 text-[#5B21B6]'
                                                                    : 'bg-amber-100 text-amber-800'
                                                        }`}
                                                    >
                                                        {msg.request_status === 'fulfilled'
                                                            ? '✓ Sorted'
                                                            : msg.request_status === 'acknowledged'
                                                                ? 'Not Sorted'
                                                                : 'Pending'}
                                                    </span>
                                                </div>
                                            )}

                                            {/* MEDIA BUBBLE (WhatsApp edge-framed photo/video) */}
                                            {msg.media_url && (
                                                <div className="-mx-1 mb-1 rounded-xl overflow-hidden bg-black/5">
                                                    {msg.media_type === 'video' ? (
                                                        <video
                                                            controls
                                                            playsInline
                                                            preload="metadata"
                                                            src={msg.media_url}
                                                            className="w-full max-h-60 bg-slate-900 rounded-xl"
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
                                                                alt="Shared photo"
                                                                className="w-full max-h-60 object-cover rounded-xl hover:opacity-95 transition cursor-zoom-in"
                                                            />
                                                        </button>
                                                    )}
                                                </div>
                                            )}

                                            {/* SHARED GUIDE WHATSAPP LINK-PREVIEW CARD */}
                                            {isResource && (
                                                <Link
                                                    href={`/learn/article/${msg.shared_resource.slug}`}
                                                    className="block mb-1 p-2 rounded-xl border-l-4 border-[#7C3AED] bg-black/[0.04] hover:bg-black/[0.07] transition"
                                                >
                                                    <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-[#6D28D9] uppercase">
                                                        <span className="flex items-center gap-1">
                                                            <BookOpen className="w-3 h-3" />
                                                            <span>Mwezi Guide</span>
                                                        </span>
                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                    </div>
                                                    <p className="font-bold text-xs text-[#111B21] mt-0.5 leading-snug">
                                                        {msg.shared_resource.title}
                                                    </p>
                                                    {msg.shared_resource.summary && (
                                                        <p className="text-[10.5px] text-[#54656F] leading-snug mt-0.5">
                                                            {msg.shared_resource.summary}
                                                        </p>
                                                    )}
                                                </Link>
                                            )}

                                            {/* MESSAGE TEXT + INLINE WHATSAPP TIMESTAMP & TICKS */}
                                            <div className="leading-[1.38] whitespace-pre-wrap break-words">
                                                <span>{msg.body}</span>
                                                <span className="inline-flex items-center gap-1 float-right ml-2.5 mt-1.5 text-[10px] text-[#667781] select-none leading-none">
                                                    <span>{msg.created_time || msg.created_at_human}</span>
                                                    {msg.is_mine && <ReadReceiptTicks readAt={msg.read_at} />}
                                                </span>
                                            </div>

                                            {/* QUOTED INLINE PARENT RESPONSE ON SUPPORT REQUEST */}
                                            {isSupportReq && msg.response_note && (
                                                <div className="clear-both mt-2 rounded-lg border-l-4 border-[#16A34A] bg-black/[0.045] px-2.5 py-1.5 space-y-0.5">
                                                    <div className="flex items-center justify-between text-[10px] font-bold text-[#15803D]">
                                                        <span>{msg.responder_name || 'Parent'}</span>
                                                        {msg.responded_at_human && (
                                                            <span className="text-[#667781] font-normal">
                                                                {msg.responded_at_human}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-[11.5px] text-[#111B21] leading-snug">
                                                        {msg.response_note}
                                                    </p>
                                                </div>
                                            )}

                                            {/* COMPACT PARENT INLINE ACTION BAR ON UNFULFILLED REQUESTS */}
                                            {isSupportReq &&
                                                activeThread.is_parent_side &&
                                                msg.request_status !== 'fulfilled' && (
                                                    <div className="clear-both mt-2 pt-1.5 border-t border-black/[0.07] space-y-1.5">
                                                        {expandedReplyId === msg.id ? (
                                                            <div className="space-y-1.5">
                                                                <input
                                                                    type="text"
                                                                    value={replyDrafts[msg.id] || ''}
                                                                    onChange={(e) =>
                                                                        setReplyDrafts((prev) => ({
                                                                            ...prev,
                                                                            [msg.id]: e.target.value,
                                                                        }))
                                                                    }
                                                                    placeholder="Add a note for this request..."
                                                                    className="w-full min-w-0 px-2.5 py-1.5 rounded-xl bg-[#FEFCFF] border border-purple-200 text-[11px] text-[#111B21]"
                                                                />
                                                                <div className="flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        disabled={busyStatusId === msg.id}
                                                                        onClick={() =>
                                                                            respondInlineToRequest(msg.id, 'acknowledged')
                                                                        }
                                                                        className="flex-1 px-2 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10.5px] font-bold"
                                                                    >
                                                                        Send Note (Not Sorted)
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        disabled={busyStatusId === msg.id}
                                                                        onClick={() =>
                                                                            respondInlineToRequest(msg.id, 'fulfilled')
                                                                        }
                                                                        className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-bold shrink-0"
                                                                    >
                                                                        Sorted ✓
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-1.5">
                                                                {msg.request_status === 'pending' && (
                                                                    <button
                                                                        type="button"
                                                                        disabled={busyStatusId === msg.id}
                                                                        onClick={() =>
                                                                            respondInlineToRequest(
                                                                                msg.id,
                                                                                'acknowledged'
                                                                            )
                                                                        }
                                                                        className="flex-1 py-1 px-2 rounded-lg bg-[#FEFCFF] hover:bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200 transition"
                                                                    >
                                                                        Not Sorted
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    disabled={busyStatusId === msg.id}
                                                                    onClick={() =>
                                                                        respondInlineToRequest(msg.id, 'fulfilled')
                                                                    }
                                                                    className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                                                                >
                                                                    Sorted ✓
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedReplyId(msg.id)}
                                                                    className="py-1 px-2 rounded-lg bg-black/[0.05] hover:bg-black/[0.09] text-[#111B21] text-[11px] font-semibold transition"
                                                                >
                                                                    Note
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                        </div>
                                    </div>
                                </React.Fragment>
                            );
                        })
                    )}

                    {/* LIVE WHATSAPP TYPING BUBBLE */}
                    {partnerTyping && (
                        <div className="flex justify-start mt-2 animate-fadeIn">
                            <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-xs bg-[#FFFFFF] shadow-[0_1px_1px_rgba(17,27,33,0.09)] inline-flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#8696A0] animate-bounce [animation-delay:-0.3s]" />
                                <span className="w-1.5 h-1.5 rounded-full bg-[#8696A0] animate-bounce [animation-delay:-0.15s]" />
                                <span className="w-1.5 h-1.5 rounded-full bg-[#8696A0] animate-bounce" />
                            </div>
                        </div>
                    )}

                    <div ref={bottomRef} className="h-1" />
                </div>

                {/* 3. COLLAPSIBLE '+' WHATSAPP QUICK-ACTIONS & 1-TAP SUPPORT SHEET */}
                {showPlusTray && (
                    <div className="bg-[#FDFBFF] border-t border-black/[0.08] px-3 py-3 space-y-2.5 z-20 shrink-0 animate-fadeIn shadow-lg">
                        <div className="flex items-center justify-between">
                            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#667781]">
                                {activeThread.is_parent_side
                                    ? '1-Tap Check-Ins & Attachments'
                                    : '1-Tap Support Requests & Attachments'}
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowPlusTray(false)}
                                className="text-[#667781] p-0.5 rounded-full hover:bg-slate-100"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Quick Action Icons Row (Photo/Video, Share Guide, Ask Luna) */}
                        <div className="grid grid-cols-3 gap-2">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-pink-50/80 hover:bg-pink-100/80 text-pink-700 transition"
                            >
                                <div className="w-9 h-9 rounded-full bg-pink-500 text-white flex items-center justify-center">
                                    <ImageIcon className="w-4 h-4" />
                                </div>
                                <span className="text-[11px] font-semibold text-[#111B21]">Photo / Video</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setShowPlusTray(false);
                                    setShowResourceDrawer(true);
                                }}
                                className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-purple-50/80 hover:bg-purple-100/80 text-[#6D28D9] transition"
                            >
                                <div className="w-9 h-9 rounded-full bg-[#7C3AED] text-white flex items-center justify-center">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                                <span className="text-[11px] font-semibold text-[#111B21]">Share Guide</span>
                            </button>

                            <Link
                                href="/luna"
                                className="flex flex-col items-center gap-1 p-2.5 rounded-2xl bg-indigo-50/80 hover:bg-indigo-100/80 text-indigo-700 transition"
                            >
                                <div className="w-9 h-9 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                                    <Sparkles className="w-4 h-4" />
                                </div>
                                <span className="text-[11px] font-semibold text-[#111B21]">Ask Luna AI</span>
                            </Link>
                        </div>

                        {/* 1-Tap Chips */}
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {activeThread.is_parent_side
                                ? PARENT_CHECK_INS.map((item, idx) => (
                                      <button
                                          key={idx}
                                          type="button"
                                          disabled={busySend}
                                          onClick={() =>
                                              postMessageAjax({
                                                  messageType: 'check_in',
                                                  body: item.body,
                                              })
                                          }
                                          className="px-3 py-1.5 rounded-full bg-[#F3E8FF] hover:bg-purple-200/70 text-[#4C1D95] text-[11px] font-semibold transition active:scale-95"
                                      >
                                          {item.emoji} {item.short}
                                      </button>
                                  ))
                                : DAUGHTER_SUPPORT_REQUESTS.map((item) => (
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
                                          className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-800 text-[11px] font-semibold transition active:scale-95"
                                      >
                                          {item.emoji} {item.label}
                                      </button>
                                  ))}
                        </div>
                    </div>
                )}

                {/* 4. SELECTED MEDIA PREVIEW STRIP */}
                {mediaPreview && (
                    <div className="bg-[#FDFBFF] border-t border-black/[0.08] px-3 py-2 flex items-center justify-between gap-2.5 z-20 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                            {mediaPreview.type === 'video' ? (
                                <video
                                    src={mediaPreview.url}
                                    className="w-11 h-11 rounded-lg object-cover bg-slate-900 shrink-0"
                                />
                            ) : (
                                <img
                                    src={mediaPreview.url}
                                    alt="Preview"
                                    className="w-11 h-11 rounded-lg object-cover shrink-0"
                                />
                            )}
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-[#111B21] leading-snug break-all">{mediaPreview.name}</p>
                                <p className="text-[10.5px] text-[#7C3AED] font-medium">
                                    Add a caption or tap send
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={clearMediaSelection}
                            className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#54656F] shrink-0"
                            aria-label="Remove attachment"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* 5. PINNED WHATSAPP-STYLE BOTTOM PILL COMPOSER */}
                <form
                    onSubmit={handleSendComposer}
                    className="bg-[#F0ECE6] px-2 py-2 flex items-end gap-1.5 z-20 shrink-0 border-t border-black/[0.05]"
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/mp4,video/webm,video/quicktime"
                        onChange={handlePickMedia}
                        className="hidden"
                    />

                    {/* '+' Quick Support & Attachment Button */}
                    <button
                        type="button"
                        onClick={() => setShowPlusTray((v) => !v)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition active:scale-90 ${
                            showPlusTray
                                ? 'bg-[#7C3AED] text-white rotate-45'
                                : 'text-[#54656F] hover:bg-black/[0.06]'
                        }`}
                        aria-label="Open quick support and attachments"
                    >
                        <Plus className="w-5 h-5" />
                    </button>

                    {/* Rounded White Input Pill + Camera Shortcut */}
                    <div className="flex-1 min-w-0 bg-[#FFFFFF] rounded-[24px] px-3.5 py-1.5 flex items-center gap-2 shadow-[0_1px_1px_rgba(17,27,33,0.06)]">
                        <input
                            ref={inputRef}
                            type="text"
                            value={draftText}
                            onChange={handleDraftChange}
                            placeholder="Message"
                            className="flex-1 min-w-0 bg-transparent border-0 p-0 text-[14px] text-[#111B21] placeholder:text-[#8696A0] focus:outline-none focus:ring-0"
                        />

                        {!draftText.trim() && (
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="text-[#54656F] hover:text-[#111B21] p-1 shrink-0 transition"
                                aria-label="Attach photo or video"
                            >
                                <Camera className="w-[19px] h-[19px]" />
                            </button>
                        )}
                    </div>

                    {/* Circular WhatsApp Send Button */}
                    <button
                        type="submit"
                        disabled={busySend || (!draftText.trim() && !mediaFile)}
                        className="w-10 h-10 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white flex items-center justify-center shrink-0 shadow-xs transition active:scale-90 disabled:opacity-45"
                        aria-label="Send message"
                    >
                        <Send className="w-4 h-4 translate-x-[0.5px]" />
                    </button>
                </form>
            </div>

            {/* SHARE EDUCATIONAL GUIDE BOTTOM SHEET */}
            {showResourceDrawer && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
                    <div className="bg-[#FFFFFF] w-full sm:max-w-md rounded-t-[26px] sm:rounded-[26px] p-5 max-h-[80dvh] flex flex-col space-y-3 shadow-2xl">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div>
                                <h3 className="text-sm font-bold text-[#111B21]">Share a Mwezi Guide</h3>
                                <p className="text-[11px] text-[#667781]">
                                    Send directly into your chat with {activeThread?.partner_name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowResourceDrawer(false)}
                                className="p-1.5 rounded-full hover:bg-slate-100 text-[#54656F]"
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
                                        <p className="text-xs font-bold text-[#111B21] leading-snug">{res.title}</p>
                                        <p className="text-[10.5px] text-[#667781] leading-snug">{res.summary}</p>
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
                                        className="px-3.5 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold shrink-0"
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
