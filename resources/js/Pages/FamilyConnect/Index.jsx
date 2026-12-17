import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import ImageLightboxModal from '@/Components/ImageLightboxModal';
import {
    enablePushNotifications,
    isPushSupported,
    syncAppBadgeAndNotifications,
    syncExistingPushSubscription,
} from '@/utils/pushNotifications';
import {
    ArrowDown,
    ArrowLeft,
    Ban,
    Bell,
    BellRing,
    BookOpen,
    Camera,
    Check,
    CheckCheck,
    CheckCircle2,
    ChevronRight,
    Clock,
    Copy,
    HeartHandshake,
    Image as ImageIcon,
    Lock,
    MessageCircle,
    Mic,
    Pause,
    Pencil,
    Play,
    Plus,
    Reply,
    Search,
    Send,
    Sparkles,
    Trash2,
    X,
} from 'lucide-react';

const REACTION_EMOJIS = ['❤️', '💜', '👍', '🙏', '😂', '😢'];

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

function formatDuration(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

function MessageStatusTicks({ sending, deliveredAt, readAt }) {
    if (sending) {
        return <Clock className="w-3 h-3 text-[#7A6F8A] shrink-0 inline-block" strokeWidth={2.2} />;
    }
    if (readAt) {
        return <CheckCheck className="w-3.5 h-3.5 text-[#0284C7] shrink-0 inline-block" strokeWidth={2.4} />;
    }
    if (deliveredAt) {
        return <CheckCheck className="w-3.5 h-3.5 text-[#7A6F8A] shrink-0 inline-block" strokeWidth={2.2} />;
    }
    return <Check className="w-3.5 h-3.5 text-[#7A6F8A] shrink-0 inline-block" strokeWidth={2.2} />;
}

function VoiceNoteBubble({ src, duration = null, isMine = false }) {
    const audioRef = useRef(null);
    const [playing, setPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [totalDuration, setTotalDuration] = useState(duration || 0);

    const togglePlay = (e) => {
        e.stopPropagation();
        if (!audioRef.current) return;
        if (playing) {
            audioRef.current.pause();
            setPlaying(false);
        } else {
            audioRef.current.play().catch(() => {});
            setPlaying(true);
        }
    };

    const pct = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

    return (
        <div className="flex items-center gap-2.5 py-1 min-w-[195px]">
            <audio
                ref={audioRef}
                src={src}
                onTimeUpdate={() => {
                    if (!audioRef.current) return;
                    setCurrentTime(audioRef.current.currentTime);
                    if (!totalDuration && Number.isFinite(audioRef.current.duration)) {
                        setTotalDuration(audioRef.current.duration);
                    }
                }}
                onLoadedMetadata={(e) => {
                    if (Number.isFinite(e.target.duration) && e.target.duration > 0 && !totalDuration) {
                        setTotalDuration(e.target.duration);
                    }
                }}
                onEnded={() => {
                    setPlaying(false);
                    setCurrentTime(0);
                }}
            />

            <button
                type="button"
                onClick={togglePlay}
                aria-label={playing ? 'Pause voice note' : 'Play voice note'}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition active:scale-95 ${
                    isMine
                        ? 'bg-m3-primary text-m3-on-primary'
                        : 'bg-m3-primary-container text-m3-on-primary-container'
                }`}
            >
                {playing ? (
                    <Pause className="w-4 h-4 fill-current" />
                ) : (
                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                )}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
                <div
                    className="h-1.5 rounded-full bg-m3-on-surface/15 overflow-hidden cursor-pointer"
                    onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        if (audioRef.current && totalDuration > 0) {
                            audioRef.current.currentTime = pos * totalDuration;
                        }
                    }}
                >
                    <div
                        className="h-full rounded-full bg-m3-primary transition-all duration-100"
                        style={{ width: `${pct}%` }}
                    />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono text-m3-on-surface-variant">
                    <span>{playing || currentTime > 0 ? formatDuration(currentTime) : formatDuration(totalDuration)}</span>
                    <span className="inline-flex items-center gap-0.5">
                        <Mic className="w-2.5 h-2.5" />
                        Voice note
                    </span>
                </div>
            </div>
        </div>
    );
}

function AvatarCircle({ name, avatar, online = false, size = 'md' }) {
    const initial = (name || 'F').trim().charAt(0).toUpperCase();
    const dims = size === 'sm' ? 'w-9 h-9 text-xs' : 'w-11 h-11 text-sm';

    return (
        <div className={`relative shrink-0 ${dims}`}>
            {avatar ? (
                <img
                    src={avatar}
                    alt={name}
                    className={`${dims} rounded-full object-cover border border-m3-outline-variant/50`}
                />
            ) : (
                <div
                    className={`${dims} rounded-full bg-m3-primary-container text-m3-on-primary-container font-bold flex items-center justify-center`}
                >
                    {initial}
                </div>
            )}
            {online && (
                <span
                    title="Online"
                    className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white"
                />
            )}
        </div>
    );
}

export default function FamilyConnectIndex({
    threads: initialThreads = [],
    activeThread: initialActiveThread = null,
    hasExplicitThread = false,
    messages: initialMessages = [],
    shareableResources = [],
}) {
    const { auth } = usePage().props;
    const isParentRole = auth?.user?.role === 'trusted_contact';

    const [threads, setThreads] = useState(initialThreads);
    const [activeThread, setActiveThread] = useState(initialActiveThread);
    const [viewMode, setViewMode] = useState(() => {
        if (initialThreads.length > 1 && !hasExplicitThread) {
            return 'list';
        }
        return initialActiveThread ? 'chat' : 'list';
    });

    const [listFilter, setListFilter] = useState('all'); // 'all' | 'unread' | 'requests'
    const [searchQuery, setSearchQuery] = useState('');
    const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
    const [inChatSearch, setInChatSearch] = useState('');

    const [liveMessages, setLiveMessages] = useState(initialMessages);
    const [draftText, setDraftText] = useState('');
    const [mediaFile, setMediaFile] = useState(null);
    const [mediaPreview, setMediaPreview] = useState(null);
    const [showPlusTray, setShowPlusTray] = useState(false);
    const [showResourceDrawer, setShowResourceDrawer] = useState(false);
    const [busySend, setBusySend] = useState(false);
    const [errorBanner, setErrorBanner] = useState('');

    // WhatsApp interactions state
    const [replyingTo, setReplyingTo] = useState(null);
    const [editingMessage, setEditingMessage] = useState(null);
    const [actionMessage, setActionMessage] = useState(null);
    const [highlightedMsgId, setHighlightedMsgId] = useState(null);
    const [lightboxSrc, setLightboxSrc] = useState(null);

    // Inline support request responder
    const [respondingRequestId, setRespondingRequestId] = useState(null);
    const [requestResponseNote, setRequestResponseNote] = useState('');

    // Voice note recorder
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const recordingTimerRef = useRef(null);
    const recordingSecondsRef = useRef(0);

    // Presence, typing & scroll
    const [partnerTyping, setPartnerTyping] = useState(false);
    const [partnerOnline, setPartnerOnline] = useState(Boolean(initialActiveThread?.partner_online));
    const [partnerLastSeen, setPartnerLastSeen] = useState(
        initialActiveThread?.partner_last_seen_label || 'Encrypted family chat'
    );
    const [showScrollBottom, setShowScrollBottom] = useState(false);
    const [pushState, setPushState] = useState('checking');

    const chatScrollRef = useRef(null);
    const bottomAnchorRef = useRef(null);
    const cameraInputRef = useRef(null);
    const galleryInputRef = useRef(null);
    const inputRef = useRef(null);
    const typingTimeoutRef = useRef(null);
    const lastTypingSentRef = useRef(0);
    const highestMessageIdRef = useRef(0);

    // Keep state synced when Inertia switches threads
    useEffect(() => {
        setThreads(initialThreads);
        setActiveThread(initialActiveThread);
        setLiveMessages(initialMessages);
        setPartnerOnline(Boolean(initialActiveThread?.partner_online));
        setPartnerLastSeen(initialActiveThread?.partner_last_seen_label || 'Encrypted family chat');
        setReplyingTo(null);
        setEditingMessage(null);
        setActionMessage(null);
        setInChatSearchOpen(false);
        setInChatSearch('');
        if (hasExplicitThread && initialActiveThread) {
            setViewMode('chat');
        }
    }, [initialActiveThread?.connection_id, initialMessages]);

    useEffect(() => {
        const maxRealId = liveMessages.reduce(
            (max, m) => (typeof m.id === 'number' && m.id > max ? m.id : max),
            0
        );
        highestMessageIdRef.current = maxRealId;
    }, [liveMessages]);

    // Sync push state & clear OS tray notifications for this open conversation
    useEffect(() => {
        if (!auth?.user?.id) return;
        syncExistingPushSubscription(auth.user.id, false, auth?.vapidPublicKey).then(setPushState);
        if (activeThread?.connection_id) {
            syncAppBadgeAndNotifications(0, `family-conn-${activeThread.connection_id}`);
        }
    }, [auth?.user?.id, activeThread?.connection_id]);

    const scrollToBottom = (smooth = true) => {
        bottomAnchorRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    };

    useEffect(() => {
        if (viewMode === 'chat') {
            scrollToBottom(false);
        }
    }, [viewMode, activeThread?.connection_id]);

    // Realtime Delta Sync Polling (2.5s when chat is open)
    useEffect(() => {
        if (!activeThread?.connection_id) return;
        let cancelled = false;

        const pollSync = async () => {
            if (cancelled || document.visibilityState === 'hidden') return;
            try {
                const res = await fetch(
                    `/family-connect/sync?connection=${activeThread.connection_id}&after_id=${highestMessageIdRef.current}`,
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
                setPartnerOnline(Boolean(data.partner_online));
                if (data.partner_last_seen_label) {
                    setPartnerLastSeen(data.partner_last_seen_label);
                }

                if (typeof data.total_unread_count === 'number') {
                    syncAppBadgeAndNotifications(data.total_unread_count, `family-conn-${activeThread.connection_id}`);
                }

                setLiveMessages((prev) => {
                    let next = prev;

                    // Append any new incoming messages
                    if (Array.isArray(data.new_messages) && data.new_messages.length > 0) {
                        const existingIds = new Set(next.map((m) => m.id));
                        const fresh = data.new_messages.filter((m) => !existingIds.has(m.id));
                        if (fresh.length > 0) {
                            next = [...next, ...fresh];
                            setTimeout(() => scrollToBottom(true), 60);
                        }
                    }

                    // Apply delivered/read receipts + edits/deletes/reactions + inline request updates
                    const updatedMsgMap = new Map(
                        (data.updated_messages || []).map((u) => [u.id, u])
                    );
                    const updatedReqMap = new Map(
                        (data.updated_requests || []).map((r) => [r.id, r])
                    );

                    const readUpTo = Number(data.read_up_to_id || 0);
                    const deliveredUpTo = Number(data.delivered_up_to_id || 0);

                    return next.map((m) => {
                        let changed = false;
                        let updated = m;

                        if (m.is_mine && typeof m.id === 'number') {
                            if (readUpTo > 0 && m.id <= readUpTo && !m.read_at) {
                                updated = {
                                    ...updated,
                                    read_at: new Date().toISOString(),
                                    delivered_at: updated.delivered_at || new Date().toISOString(),
                                };
                                changed = true;
                            } else if (deliveredUpTo > 0 && m.id <= deliveredUpTo && !m.delivered_at) {
                                updated = { ...updated, delivered_at: new Date().toISOString() };
                                changed = true;
                            }
                        }

                        const mut = updatedMsgMap.get(m.id);
                        if (mut) {
                            const reactionsChanged =
                                JSON.stringify(mut.reactions || []) !== JSON.stringify(updated.reactions || []);
                            if (
                                mut.body !== updated.body ||
                                mut.is_edited !== updated.is_edited ||
                                mut.is_deleted !== updated.is_deleted ||
                                reactionsChanged
                            ) {
                                updated = {
                                    ...updated,
                                    body: mut.body,
                                    is_edited: mut.is_edited,
                                    is_deleted: mut.is_deleted,
                                    reactions: mut.reactions || [],
                                    media_url: mut.is_deleted ? null : updated.media_url,
                                    media_type: mut.is_deleted ? null : updated.media_type,
                                };
                                changed = true;
                            }
                        }

                        const req = updatedReqMap.get(m.id);
                        if (req && (req.request_status !== updated.request_status || req.response_note !== updated.response_note)) {
                            updated = {
                                ...updated,
                                request_status: req.request_status,
                                response_note: req.response_note,
                                responded_at: req.responded_at,
                                responded_at_human: req.responded_at_human,
                                responder_name: req.responder_name,
                            };
                            changed = true;
                        }

                        return changed ? updated : m;
                    });
                });
            } catch {
                // ignore offline poll errors
            }
        };

        const interval = setInterval(pollSync, 2800);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [activeThread?.connection_id]);

    // Typing signal helper
    const signalTyping = (isTyping) => {
        if (!activeThread?.connection_id) return;
        const now = Date.now();
        if (isTyping && now - lastTypingSentRef.current < 2200) return;
        lastTypingSentRef.current = now;

        fetch('/family-connect/typing', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': getCsrfToken(),
            },
            body: JSON.stringify({
                trusted_connection_id: activeThread.connection_id,
                is_typing: isTyping,
            }),
        }).catch(() => {});
    };

    const handleDraftChange = (val) => {
        setDraftText(val);
        if (val.trim().length > 0) {
            signalTyping(true);
            clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => signalTyping(false), 3200);
        } else {
            signalTyping(false);
        }
    };

    const handleMediaPick = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setMediaFile(file);
        setMediaPreview({
            url: URL.createObjectURL(file),
            isVideo: file.type.startsWith('video/'),
            name: file.name,
        });
        setShowPlusTray(false);
        e.target.value = '';
    };

    const clearMedia = () => {
        if (mediaPreview?.url) URL.revokeObjectURL(mediaPreview.url);
        setMediaFile(null);
        setMediaPreview(null);
    };

    // Core optimistic send (text, media, support request, check-in, shared guide)
    const sendMessage = async ({
        messageType = 'text',
        body = null,
        requestCategory = null,
        sharedResourceId = null,
        audioBlob = null,
        audioDuration = null,
    } = {}) => {
        if (!activeThread?.connection_id || busySend) return;

        // If editing an existing message, save edit instead
        if (editingMessage && messageType === 'text' && !audioBlob && !mediaFile) {
            const newBody = (body ?? draftText).trim();
            if (!newBody) return;
            setBusySend(true);
            setErrorBanner('');
            try {
                const res = await fetch(`/family-connect/messages/${editingMessage.id}`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': getCsrfToken(),
                    },
                    body: JSON.stringify({ body: newBody }),
                });
                const data = await res.json();
                if (res.ok && data.message) {
                    setLiveMessages((prev) => prev.map((m) => (m.id === data.message.id ? data.message : m)));
                    setEditingMessage(null);
                    setDraftText('');
                } else {
                    setErrorBanner(data.message || 'Could not edit message.');
                }
            } catch {
                setErrorBanner('Network error while editing message.');
            } finally {
                setBusySend(false);
            }
            return;
        }

        const textBody = (body !== null ? body : draftText).trim();
        if (!textBody && !mediaFile && !audioBlob && !sharedResourceId) return;

        setBusySend(true);
        setErrorBanner('');
        setShowPlusTray(false);
        setShowResourceDrawer(false);
        signalTyping(false);

        const tempId = `temp-${Date.now()}`;
        const optimisticMsg = {
            id: tempId,
            is_mine: true,
            sending: true,
            sender_name: auth?.user?.name || 'You',
            message_type: messageType,
            request_category: requestCategory,
            request_status: messageType === 'support_request' ? 'pending' : null,
            body: textBody || (audioBlob ? 'Voice note' : mediaPreview?.isVideo ? 'Shared a video' : 'Shared a photo'),
            media_type: audioBlob ? 'audio' : mediaPreview ? (mediaPreview.isVideo ? 'video' : 'image') : null,
            media_url: audioBlob ? URL.createObjectURL(audioBlob) : mediaPreview?.url || null,
            audio_duration: audioDuration,
            reply_to: replyingTo
                ? {
                      id: replyingTo.id,
                      sender_name: replyingTo.is_mine ? 'You' : replyingTo.sender_name,
                      is_mine: replyingTo.is_mine,
                      preview: replyingTo.body,
                  }
                : null,
            reactions: [],
            created_time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
            created_date_label: 'Today',
        };

        setLiveMessages((prev) => [...prev, optimisticMsg]);
        setDraftText('');
        const currentReplyId = replyingTo?.id || null;
        setReplyingTo(null);
        const fileToSend = mediaFile;
        clearMedia();
        setTimeout(() => scrollToBottom(true), 40);

        const formData = new FormData();
        formData.append('trusted_connection_id', activeThread.connection_id);
        formData.append('message_type', messageType);
        if (textBody) formData.append('body', textBody);
        if (requestCategory) formData.append('request_category', requestCategory);
        if (sharedResourceId) formData.append('shared_resource_id', sharedResourceId);
        if (currentReplyId && typeof currentReplyId === 'number') {
            formData.append('reply_to_message_id', currentReplyId);
        }
        if (fileToSend) formData.append('media', fileToSend);
        if (audioBlob) {
            formData.append('audio', audioBlob, 'voicenote.webm');
            formData.append('audio_duration', String(audioDuration || 0));
        }

        try {
            const res = await fetch('/family-connect/messages', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: formData,
            });
            const data = await res.json();
            if (res.ok && data.message) {
                setLiveMessages((prev) => prev.map((m) => (m.id === tempId ? data.message : m)));
            } else {
                setLiveMessages((prev) => prev.filter((m) => m.id !== tempId));
                setErrorBanner(data.message || 'Could not send message.');
            }
        } catch {
            setLiveMessages((prev) => prev.filter((m) => m.id !== tempId));
            setErrorBanner('Connection error. Please try again.');
        } finally {
            setBusySend(false);
        }
    };

    // Voice note recording
    const startVoiceRecording = async () => {
        setErrorBanner('');
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            audioChunksRef.current = [];
            recordingSecondsRef.current = 0;
            setRecordingTime(0);

            const recorder = new MediaRecorder(stream);
            mediaRecorderRef.current = recorder;

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) audioChunksRef.current.push(e.data);
            };
            recorder.onstop = () => {
                const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                stream.getTracks().forEach((t) => t.stop());
                if (blob.size > 0) {
                    sendMessage({
                        messageType: 'text',
                        body: 'Voice note',
                        audioBlob: blob,
                        audioDuration: Math.max(1, recordingSecondsRef.current),
                    });
                }
            };

            recorder.start();
            setIsRecording(true);
            recordingTimerRef.current = setInterval(() => {
                recordingSecondsRef.current += 1;
                setRecordingTime(recordingSecondsRef.current);
            }, 1000);
        } catch {
            setErrorBanner('Microphone permission is required to record voice notes.');
        }
    };

    const stopVoiceRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            clearInterval(recordingTimerRef.current);
            setIsRecording(false);
            mediaRecorderRef.current.stop();
        }
    };

    const cancelVoiceRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            clearInterval(recordingTimerRef.current);
            mediaRecorderRef.current.ondataavailable = null;
            mediaRecorderRef.current.onstop = null;
            mediaRecorderRef.current.stream?.getTracks().forEach((t) => t.stop());
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            setRecordingTime(0);
        }
    };

    // Toggle emoji reaction
    const handleReact = async (msg, emoji) => {
        if (typeof msg.id !== 'number') return;
        setActionMessage(null);
        try {
            const res = await fetch(`/family-connect/messages/${msg.id}/react`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ emoji }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setLiveMessages((prev) =>
                    prev.map((m) => (m.id === msg.id ? { ...m, reactions: data.reactions || [] } : m))
                );
            }
        } catch {}
    };

    // Delete for everyone
    const handleDeleteMessage = async (msg) => {
        if (typeof msg.id !== 'number') return;
        setActionMessage(null);
        try {
            const res = await fetch(`/family-connect/messages/${msg.id}`, {
                method: 'DELETE',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });
            const data = await res.json();
            if (res.ok && data.message) {
                setLiveMessages((prev) => prev.map((m) => (m.id === msg.id ? data.message : m)));
            }
        } catch {}
    };

    // Inline support request status response
    const handleUpdateRequestStatus = async (msgId, status) => {
        try {
            const res = await fetch(`/family-connect/messages/${msgId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    request_status: status,
                    response_note: requestResponseNote.trim() || null,
                }),
            });
            const data = await res.json();
            if (res.ok && data.message) {
                setLiveMessages((prev) => prev.map((m) => (m.id === msgId ? data.message : m)));
                setRespondingRequestId(null);
                setRequestResponseNote('');
            }
        } catch {}
    };

    const jumpToMessage = (targetId) => {
        const el = document.getElementById(`fc-msg-${targetId}`);
        if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedMsgId(targetId);
        setTimeout(() => setHighlightedMsgId(null), 1600);
    };

    const openThread = (connId) => {
        if (activeThread?.connection_id === connId) {
            setViewMode('chat');
            return;
        }
        router.visit(`/family-connect?connection=${connId}`, { preserveScroll: true });
    };

    const filteredThreads = useMemo(() => {
        return threads.filter((t) => {
            if (listFilter === 'unread' && !(t.unread_count > 0)) return false;
            if (listFilter === 'requests' && !(t.pending_requests_count > 0)) return false;
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                return (
                    (t.partner_name || '').toLowerCase().includes(q) ||
                    (t.last_message_preview || '').toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [threads, listFilter, searchQuery]);

    const visibleMessages = useMemo(() => {
        if (!inChatSearch.trim()) return liveMessages;
        const q = inChatSearch.toLowerCase();
        return liveMessages.filter((m) => (m.body || '').toLowerCase().includes(q));
    }, [liveMessages, inChatSearch]);

    const handleEnablePush = async () => {
        const res = await enablePushNotifications(auth?.vapidPublicKey);
        if (res.ok) setPushState('subscribed');
    };

    const isMobileChatOpen = viewMode === 'chat' && Boolean(activeThread);

    return (
        <MobileAppLayout
            title="Family Connect"
            hideHeader={isMobileChatOpen}
            showNav={!isMobileChatOpen}
            fullHeight={true}
        >
            <Head title="Family Connect — Encrypted Chat" />

            <div className="flex h-full w-full min-h-0 overflow-hidden bg-m3-surface">
                {/* LEFT PANE: WHATSAPP CHATS LIST (Always visible on desktop md+, toggled on mobile) */}
                <aside
                    className={`${
                        isMobileChatOpen ? 'hidden md:flex' : 'flex'
                    } flex-col w-full md:w-[320px] lg:w-[350px] shrink-0 h-full bg-m3-surface-container-lowest md:border-r border-m3-outline-variant/60`}
                >
                    {/* Chats List Header */}
                    <div className="px-4 pt-3 pb-3 space-y-2.5 border-b border-m3-outline-variant/40">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h1 className="text-lg font-extrabold text-m3-on-surface tracking-tight leading-tight">
                                    Inbox
                                </h1>
                                <p className="text-[11px] text-m3-on-surface-variant flex items-center gap-1 mt-0.5">
                                    <Lock className="w-3 h-3 text-m3-primary shrink-0" />
                                    Private encrypted family circle
                                </p>
                            </div>
                            <Link
                                href={isParentRole ? '/trusted-circle/companion' : '/trusted-circle'}
                                className="px-3 py-1.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 shrink-0"
                            >
                                <HeartHandshake className="w-3.5 h-3.5" />
                                Circle
                            </Link>
                        </div>

                        {/* Search Bar */}
                        <div className="relative">
                            <Search className="w-4 h-4 text-m3-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search family chats..."
                                className="w-full rounded-full bg-m3-surface-container-low border border-m3-outline-variant/40 pl-10 pr-4 py-2 text-xs text-m3-on-surface placeholder:text-m3-on-surface-variant focus:ring-2 focus:ring-m3-primary/40"
                            />
                        </div>

                        {/* WhatsApp Filter Chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                            {[
                                { id: 'all', label: `All (${threads.length})` },
                                {
                                    id: 'unread',
                                    label: `Unread (${threads.filter((t) => t.unread_count > 0).length})`,
                                },
                                {
                                    id: 'requests',
                                    label: `Requests (${threads.filter((t) => t.pending_requests_count > 0).length})`,
                                },
                            ].map((chip) => (
                                <button
                                    key={chip.id}
                                    type="button"
                                    onClick={() => setListFilter(chip.id)}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition shrink-0 ${
                                        listFilter === chip.id
                                            ? 'bg-m3-primary text-m3-on-primary'
                                            : 'bg-m3-surface-container text-m3-on-surface-variant hover:bg-m3-surface-container-high'
                                    }`}
                                >
                                    {chip.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Threads Scroll List */}
                    <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-m3-outline-variant/30">
                        {filteredThreads.length === 0 ? (
                            <div className="p-6 text-center space-y-2">
                                <MessageCircle className="w-10 h-10 text-m3-primary/40 mx-auto" />
                                <p className="text-sm font-bold text-m3-on-surface">No family chats yet</p>
                                <p className="text-xs text-m3-on-surface-variant">
                                    Connect with a parent, guardian, or trusted companion to start private encrypted messaging.
                                </p>
                                <Link
                                    href={isParentRole ? '/trusted-circle/companion' : '/trusted-circle'}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold mt-2"
                                >
                                    Manage Trusted Circle
                                </Link>
                            </div>
                        ) : (
                            filteredThreads.map((t) => {
                                const isSelected = activeThread?.connection_id === t.connection_id;
                                return (
                                    <button
                                        key={t.connection_id}
                                        type="button"
                                        onClick={() => openThread(t.connection_id)}
                                        className={`w-full text-left px-3.5 py-3 flex items-center gap-3 transition ${
                                            isSelected
                                                ? 'bg-m3-primary-container/45'
                                                : 'hover:bg-m3-surface-container-low'
                                        }`}
                                    >
                                        <AvatarCircle
                                            name={t.partner_name}
                                            avatar={t.partner_avatar}
                                            online={Boolean(t.partner_online)}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-sm font-bold text-m3-on-surface truncate">
                                                    {t.partner_name}
                                                </span>
                                                <span
                                                    className={`text-[11px] shrink-0 ${
                                                        t.unread_count > 0
                                                            ? 'text-m3-primary font-bold'
                                                            : 'text-m3-on-surface-variant'
                                                    }`}
                                                >
                                                    {t.last_message_time}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 mt-0.5">
                                                <div className="flex items-center gap-1 min-w-0 text-xs text-m3-on-surface-variant">
                                                    {t.last_message_is_mine && (
                                                        <MessageStatusTicks
                                                            deliveredAt={t.last_message_delivered}
                                                            readAt={t.last_message_read}
                                                        />
                                                    )}
                                                    <span className="truncate">{t.last_message_preview}</span>
                                                </div>
                                                <div className="flex items-center gap-1 shrink-0">
                                                    {t.pending_requests_count > 0 && (
                                                        <span className="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                                            {t.pending_requests_count} req
                                                        </span>
                                                    )}
                                                    {t.unread_count > 0 && (
                                                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-m3-primary text-m3-on-primary text-[10px] font-bold flex items-center justify-center">
                                                            {t.unread_count > 99 ? '99+' : t.unread_count}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>

                {/* RIGHT PANE: WHATSAPP ACTIVE CHAT SCREEN */}
                <section
                    className={`${
                        isMobileChatOpen ? 'flex' : 'hidden md:flex'
                    } flex-1 flex-col h-full min-w-0 min-h-0 relative`}
                >
                    {!activeThread ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2 mwezi-chat-wallpaper">
                            <div className="w-16 h-16 rounded-full bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center">
                                <MessageCircle className="w-8 h-8" />
                            </div>
                            <h2 className="text-base font-extrabold text-m3-on-surface">
                                Select a conversation
                            </h2>
                            <p className="text-xs text-m3-on-surface-variant max-w-xs">
                                Choose a family member on the left to send encrypted messages, voice notes, photos, and discreet support requests.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* WHATSAPP TOP HEADER BAR (Respects iPhone Dynamic Island / Status Bar safe-top) */}
                            <header
                                className="mwezi-chat-header shrink-0 bg-m3-primary-container text-m3-on-primary-container border-b border-m3-outline-variant/50 px-3 sm:px-4 pb-2.5 flex items-center justify-between gap-2 z-20"
                                style={{ paddingTop: 'calc(0.625rem + env(safe-area-inset-top, 0px))' }}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('list')}
                                        aria-label="Back to chats"
                                        className="md:hidden w-9 h-9 rounded-full flex items-center justify-center hover:bg-m3-on-primary-container/10 active:scale-95 transition shrink-0"
                                    >
                                        <ArrowLeft className="w-5 h-5" />
                                    </button>

                                    <AvatarCircle
                                        name={activeThread.partner_name}
                                        avatar={activeThread.partner_avatar}
                                        online={partnerOnline}
                                        size="sm"
                                    />

                                    <div className="min-w-0">
                                        <h2 className="text-sm font-bold leading-tight truncate">
                                            {activeThread.partner_name}
                                        </h2>
                                        <p className="text-[11px] leading-tight opacity-90 truncate">
                                            {partnerTyping ? (
                                                <span className="font-bold text-m3-primary">typing...</span>
                                            ) : partnerOnline ? (
                                                <span className="font-bold text-emerald-700">online</span>
                                            ) : (
                                                partnerLastSeen
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setInChatSearchOpen((v) => !v);
                                            setInChatSearch('');
                                        }}
                                        aria-label="Search in chat"
                                        className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-m3-on-primary-container/10 transition"
                                    >
                                        <Search className="w-4 h-4" />
                                    </button>

                                    {isPushSupported() && pushState !== 'subscribed' && (
                                        <button
                                            type="button"
                                            onClick={handleEnablePush}
                                            title="Enable push notifications"
                                            className="px-2.5 py-1.5 rounded-full bg-m3-primary text-m3-on-primary text-[11px] font-bold inline-flex items-center gap-1 transition"
                                        >
                                            <BellRing className="w-3.5 h-3.5" />
                                            <span className="hidden sm:inline">Alerts</span>
                                        </button>
                                    )}
                                </div>
                            </header>

                            {/* Expandable In-Chat Search Strip */}
                            {inChatSearchOpen && (
                                <div className="shrink-0 bg-m3-surface-container-lowest border-b border-m3-outline-variant/60 px-3 py-2 flex items-center gap-2 z-10">
                                    <Search className="w-4 h-4 text-m3-on-surface-variant shrink-0" />
                                    <input
                                        type="text"
                                        autoFocus
                                        value={inChatSearch}
                                        onChange={(e) => setInChatSearch(e.target.value)}
                                        placeholder="Search messages in this chat..."
                                        className="flex-1 bg-transparent border-0 text-xs text-m3-on-surface focus:ring-0 p-0"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setInChatSearch('');
                                            setInChatSearchOpen(false);
                                        }}
                                        className="p-1 text-m3-on-surface-variant hover:text-m3-on-surface"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>
                            )}

                            {/* MESSAGES CANVAS WITH WHATSAPP WALLPAPER */}
                            <div
                                ref={chatScrollRef}
                                onScroll={(e) => {
                                    const el = e.currentTarget;
                                    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
                                    setShowScrollBottom(distFromBottom > 240);
                                }}
                                onClick={() => setActionMessage(null)}
                                className="mwezi-chat-wallpaper flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 space-y-1.5 relative"
                            >
                                {/* Encrypted notice pill */}
                                <div className="flex justify-center pb-2">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 text-[10.5px] font-semibold text-m3-on-surface-variant shadow-2xs border border-m3-outline-variant/40">
                                        <Lock className="w-3 h-3 text-m3-primary" />
                                        Messages are end-to-end encrypted inside your Mwezi circle
                                    </span>
                                </div>

                                {visibleMessages.map((msg, idx) => {
                                    const prev = idx > 0 ? visibleMessages[idx - 1] : null;
                                    const showDateDivider =
                                        !prev || prev.created_date_label !== msg.created_date_label;
                                    const isGroupedWithPrev =
                                        !showDateDivider && prev && prev.is_mine === msg.is_mine;
                                    const isHighlighted = highlightedMsgId === msg.id;

                                    return (
                                        <React.Fragment key={msg.id}>
                                            {showDateDivider && (
                                                <div className="flex justify-center py-2 sticky top-1 z-10 pointer-events-none">
                                                    <span className="px-3 py-0.5 rounded-full bg-white/95 text-[10.5px] font-bold text-m3-on-surface-variant shadow-xs border border-m3-outline-variant/40">
                                                        {msg.created_date_label || 'Today'}
                                                    </span>
                                                </div>
                                            )}

                                            <div
                                                id={`fc-msg-${msg.id}`}
                                                className={`flex flex-col ${
                                                    msg.is_mine ? 'items-end' : 'items-start'
                                                } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-2'} transition-colors duration-500 ${
                                                    isHighlighted ? 'bg-m3-primary/15 rounded-2xl py-1' : ''
                                                }`}
                                            >
                                                <div
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (typeof msg.id === 'number' && !msg.is_deleted) {
                                                            setActionMessage((curr) => (curr?.id === msg.id ? null : msg));
                                                        }
                                                    }}
                                                    className={`relative max-w-[85%] sm:max-w-[74%] px-3 py-2 shadow-2xs cursor-pointer select-text ${
                                                        msg.is_mine
                                                            ? `bg-m3-primary-container text-m3-on-primary-container ${
                                                                  isGroupedWithPrev
                                                                      ? 'rounded-2xl'
                                                                      : 'rounded-2xl rounded-tr-xs'
                                                              }`
                                                            : `bg-m3-surface-container-lowest text-m3-on-surface border border-m3-outline-variant/40 ${
                                                                  isGroupedWithPrev
                                                                      ? 'rounded-2xl'
                                                                      : 'rounded-2xl rounded-tl-xs'
                                                              }`
                                                    }`}
                                                >
                                                    {/* Quoted Reply Preview Inside Bubble */}
                                                    {msg.reply_to && !msg.is_deleted && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                jumpToMessage(msg.reply_to.id);
                                                            }}
                                                            className="w-full text-left mb-1.5 pl-2.5 pr-2 py-1.5 rounded-lg bg-black/[0.05] border-l-[3px] border-m3-primary block"
                                                        >
                                                            <p className="text-[10.5px] font-bold text-m3-primary leading-tight">
                                                                {msg.reply_to.sender_name}
                                                            </p>
                                                            <p className="text-[11px] text-m3-on-surface-variant truncate mt-0.5">
                                                                {msg.reply_to.preview}
                                                            </p>
                                                        </button>
                                                    )}

                                                    {/* Deleted Message Tombstone */}
                                                    {msg.is_deleted ? (
                                                        <p className="text-xs italic text-m3-on-surface-variant flex items-center gap-1.5 py-0.5">
                                                            <Ban className="w-3.5 h-3.5 shrink-0" />
                                                            This message was deleted
                                                        </p>
                                                    ) : (
                                                        <>
                                                            {/* Support Request Badge */}
                                                            {msg.message_type === 'support_request' && (
                                                                <div className="mb-1.5 flex items-center justify-between gap-2 pb-1 border-b border-black/10">
                                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                                                                        Support Request
                                                                    </span>
                                                                    <span
                                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                                                            msg.request_status === 'fulfilled'
                                                                                ? 'bg-emerald-100 text-emerald-800'
                                                                                : msg.request_status === 'acknowledged'
                                                                                    ? 'bg-amber-100 text-amber-800'
                                                                                    : 'bg-rose-100 text-rose-800'
                                                                        }`}
                                                                    >
                                                                        {msg.request_status || 'pending'}
                                                                    </span>
                                                                </div>
                                                            )}

                                                            {/* Voice Note Player */}
                                                            {msg.media_type === 'audio' && msg.media_url && (
                                                                <VoiceNoteBubble
                                                                    src={msg.media_url}
                                                                    duration={msg.audio_duration}
                                                                    isMine={msg.is_mine}
                                                                />
                                                            )}

                                                            {/* Image Media */}
                                                            {msg.media_type === 'image' && msg.media_url && (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setLightboxSrc(msg.media_url);
                                                                    }}
                                                                    className="block mb-1.5 rounded-xl overflow-hidden"
                                                                >
                                                                    <img
                                                                        src={msg.media_url}
                                                                        alt="Shared attachment"
                                                                        className="max-h-60 w-auto rounded-xl object-cover"
                                                                    />
                                                                </button>
                                                            )}

                                                            {/* Video Media */}
                                                            {msg.media_type === 'video' && msg.media_url && (
                                                                <video
                                                                    controls
                                                                    src={msg.media_url}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    className="max-h-60 rounded-xl mb-1.5"
                                                                />
                                                            )}

                                                            {/* Shared Learn Guide Card */}
                                                            {msg.shared_resource && (
                                                                <Link
                                                                    href={`/learn/article/${msg.shared_resource.slug}`}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    className="mb-1.5 p-2.5 rounded-xl bg-white/85 border border-m3-outline-variant/50 flex items-center gap-2.5 hover:bg-white transition"
                                                                >
                                                                    <div className="w-8 h-8 rounded-lg bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center shrink-0">
                                                                        <BookOpen className="w-4 h-4" />
                                                                    </div>
                                                                    <div className="min-w-0 flex-1">
                                                                        <p className="text-xs font-bold text-m3-on-surface leading-snug">
                                                                            {msg.shared_resource.title}
                                                                        </p>
                                                                        <p className="text-[10.5px] text-m3-on-surface-variant">
                                                                            {msg.shared_resource.read_time_minutes || 3} min read · Tap to open
                                                                        </p>
                                                                    </div>
                                                                    <ChevronRight className="w-4 h-4 text-m3-on-surface-variant shrink-0" />
                                                                </Link>
                                                            )}

                                                            {/* Text Body (skip redundant "Voice note" text on pure audio bubble) */}
                                                            {msg.body &&
                                                                !(msg.media_type === 'audio' && msg.body === 'Voice note') && (
                                                                    <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap break-words">
                                                                        {msg.body}
                                                                    </p>
                                                                )}

                                                            {/* Inline Support Request Response (if responded) */}
                                                            {msg.message_type === 'support_request' && msg.response_note && (
                                                                <div className="mt-2 p-2 rounded-xl bg-white/80 text-xs border border-emerald-200">
                                                                    <p className="text-[10px] font-bold text-emerald-700">
                                                                        {msg.responder_name || 'Parent'} replied:
                                                                    </p>
                                                                    <p className="text-m3-on-surface mt-0.5">{msg.response_note}</p>
                                                                </div>
                                                            )}

                                                            {/* Parent Quick Action for Pending Support Request */}
                                                            {msg.message_type === 'support_request' &&
                                                                !msg.is_mine &&
                                                                msg.request_status !== 'fulfilled' && (
                                                                    <div
                                                                        className="mt-2 pt-2 border-t border-black/10 space-y-1.5"
                                                                        onClick={(e) => e.stopPropagation()}
                                                                    >
                                                                        {respondingRequestId === msg.id ? (
                                                                            <div className="space-y-1.5">
                                                                                <input
                                                                                    type="text"
                                                                                    value={requestResponseNote}
                                                                                    onChange={(e) =>
                                                                                        setRequestResponseNote(e.target.value)
                                                                                    }
                                                                                    placeholder="Add a warm note (optional)..."
                                                                                    className="w-full rounded-lg border border-m3-outline-variant bg-white px-2.5 py-1.5 text-xs"
                                                                                />
                                                                                <div className="flex items-center gap-1.5">
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() =>
                                                                                            handleUpdateRequestStatus(
                                                                                                msg.id,
                                                                                                'acknowledged'
                                                                                            )
                                                                                        }
                                                                                        className="px-2.5 py-1 rounded-full bg-amber-600 text-white text-[11px] font-bold"
                                                                                    >
                                                                                        On it
                                                                                    </button>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() =>
                                                                                            handleUpdateRequestStatus(
                                                                                                msg.id,
                                                                                                'fulfilled'
                                                                                            )
                                                                                        }
                                                                                        className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-bold"
                                                                                    >
                                                                                        Done / Delivered
                                                                                    </button>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => setRespondingRequestId(null)}
                                                                                        className="px-2 py-1 text-[11px] text-m3-on-surface-variant"
                                                                                    >
                                                                                        Cancel
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setRespondingRequestId(msg.id)}
                                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-m3-primary text-m3-on-primary text-[11px] font-bold"
                                                                            >
                                                                                <CheckCircle2 className="w-3 h-3" />
                                                                                Respond to Request
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                        </>
                                                    )}

                                                    {/* Timestamp + Edited + 4-State WhatsApp Ticks */}
                                                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#6E637C]">
                                                        {msg.is_edited && <span className="italic">edited</span>}
                                                        <span>{msg.created_time}</span>
                                                        {msg.is_mine && (
                                                            <MessageStatusTicks
                                                                sending={msg.sending}
                                                                deliveredAt={msg.delivered_at}
                                                                readAt={msg.read_at}
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Tucked Emoji Reaction Pills */}
                                                    {Array.isArray(msg.reactions) && msg.reactions.length > 0 && (
                                                        <div
                                                            className={`flex flex-wrap gap-1 mt-1 -mb-4 ${
                                                                msg.is_mine ? 'justify-end' : 'justify-start'
                                                            }`}
                                                        >
                                                            {msg.reactions.map((r) => (
                                                                <button
                                                                    key={r.emoji}
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        handleReact(msg, r.emoji);
                                                                    }}
                                                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[11px] shadow-xs border ${
                                                                        r.reacted_by_me
                                                                            ? 'bg-m3-primary-container border-m3-primary/40 text-m3-on-primary-container font-bold'
                                                                            : 'bg-white border-m3-outline-variant/60 text-m3-on-surface'
                                                                    }`}
                                                                >
                                                                    <span>{r.emoji}</span>
                                                                    {r.count > 1 && <span className="text-[10px]">{r.count}</span>}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* WhatsApp Message Action Bar (Emoji Picker + Reply / Copy / Edit / Delete) */}
                                                {actionMessage?.id === msg.id && !msg.is_deleted && (
                                                    <div
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="mt-2 bg-white rounded-2xl shadow-lg border border-m3-outline-variant/60 p-1.5 space-y-1.5 z-20 animate-fadeIn"
                                                    >
                                                        <div className="flex items-center gap-1 px-1">
                                                            {REACTION_EMOJIS.map((emoji) => (
                                                                <button
                                                                    key={emoji}
                                                                    type="button"
                                                                    onClick={() => handleReact(msg, emoji)}
                                                                    className="w-8 h-8 rounded-full hover:bg-m3-surface-container flex items-center justify-center text-base transition active:scale-90"
                                                                >
                                                                    {emoji}
                                                                </button>
                                                            ))}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-1 border-t border-m3-outline-variant/40 pt-1 px-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setReplyingTo(msg);
                                                                    setEditingMessage(null);
                                                                    setActionMessage(null);
                                                                    inputRef.current?.focus();
                                                                }}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-m3-on-surface hover:bg-m3-surface-container"
                                                            >
                                                                <Reply className="w-3.5 h-3.5" />
                                                                Reply
                                                            </button>
                                                            {msg.body && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        navigator.clipboard?.writeText(msg.body);
                                                                        setActionMessage(null);
                                                                    }}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-m3-on-surface hover:bg-m3-surface-container"
                                                                >
                                                                    <Copy className="w-3.5 h-3.5" />
                                                                    Copy
                                                                </button>
                                                            )}
                                                            {msg.can_edit && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingMessage(msg);
                                                                        setReplyingTo(null);
                                                                        setDraftText(msg.body || '');
                                                                        setActionMessage(null);
                                                                        inputRef.current?.focus();
                                                                    }}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-m3-primary hover:bg-m3-primary-container/50"
                                                                >
                                                                    <Pencil className="w-3.5 h-3.5" />
                                                                    Edit
                                                                </button>
                                                            )}
                                                            {msg.is_mine && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteMessage(msg)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-m3-error hover:bg-m3-error-container/50"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                    Delete
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </React.Fragment>
                                    );
                                })}

                                {/* Live Typing Indicator Bubble */}
                                {partnerTyping && (
                                    <div className="flex items-start pt-1">
                                        <div className="bg-white border border-m3-outline-variant/40 rounded-2xl rounded-tl-xs px-3.5 py-2.5 shadow-2xs inline-flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-m3-primary animate-bounce" />
                                            <span
                                                className="w-1.5 h-1.5 rounded-full bg-m3-primary animate-bounce"
                                                style={{ animationDelay: '0.15s' }}
                                            />
                                            <span
                                                className="w-1.5 h-1.5 rounded-full bg-m3-primary animate-bounce"
                                                style={{ animationDelay: '0.3s' }}
                                            />
                                        </div>
                                    </div>
                                )}

                                <div ref={bottomAnchorRef} className="h-3" />
                            </div>

                            {/* Floating Scroll-to-Bottom Button */}
                            {showScrollBottom && (
                                <button
                                    type="button"
                                    onClick={() => scrollToBottom(true)}
                                    aria-label="Scroll to latest messages"
                                    className="absolute bottom-20 right-4 z-20 w-10 h-10 rounded-full bg-white text-m3-on-surface shadow-md border border-m3-outline-variant/60 flex items-center justify-center hover:bg-m3-surface-container-low active:scale-95 transition"
                                >
                                    <ArrowDown className="w-5 h-5" />
                                </button>
                            )}

                            {/* BOTTOM COMPOSER AREA (WhatsApp-style pixel-aligned dock with iPhone safe-bottom) */}
                            <div
                                className="shrink-0 bg-m3-surface-container-low px-2.5 sm:px-4 pt-2 space-y-2 border-t border-m3-outline-variant/50 z-20"
                                style={{ paddingBottom: 'calc(0.625rem + env(safe-area-inset-bottom, 0px))' }}
                            >
                                {errorBanner && (
                                    <div className="px-3 py-1.5 rounded-xl bg-m3-error-container text-m3-on-error-container text-xs font-semibold flex items-center justify-between gap-2">
                                        <span>{errorBanner}</span>
                                        <button type="button" onClick={() => setErrorBanner('')}>
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                )}

                                {/* Quoted Reply OR Editing Bar */}
                                {(replyingTo || editingMessage) && (
                                    <div className="bg-white rounded-2xl px-3 py-2 border-l-4 border-m3-primary shadow-2xs flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold text-m3-primary">
                                                {editingMessage
                                                    ? 'Editing message'
                                                    : `Replying to ${replyingTo.is_mine ? 'yourself' : replyingTo.sender_name}`}
                                            </p>
                                            <p className="text-xs text-m3-on-surface-variant truncate">
                                                {(editingMessage || replyingTo).body}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReplyingTo(null);
                                                setEditingMessage(null);
                                                if (editingMessage) setDraftText('');
                                            }}
                                            className="p-1 text-m3-on-surface-variant hover:text-m3-on-surface"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}

                                {/* Media Attachment Preview */}
                                {mediaPreview && (
                                    <div className="bg-white rounded-2xl p-2 border border-m3-outline-variant/60 flex items-center justify-between gap-2.5">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            {mediaPreview.isVideo ? (
                                                <video src={mediaPreview.url} className="w-12 h-12 rounded-xl object-cover" />
                                            ) : (
                                                <img
                                                    src={mediaPreview.url}
                                                    alt="Preview"
                                                    className="w-12 h-12 rounded-xl object-cover"
                                                />
                                            )}
                                            <span className="text-xs font-semibold text-m3-on-surface truncate">
                                                {mediaPreview.name}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={clearMedia}
                                            className="p-1.5 rounded-full bg-m3-surface-container text-m3-on-surface"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}

                                {/* '+' Attachment & Mwezi Support Tray */}
                                {showPlusTray && (
                                    <div className="bg-white rounded-3xl p-3 border border-m3-outline-variant/60 shadow-lg space-y-3 animate-fadeIn">
                                        <div className="grid grid-cols-3 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => cameraInputRef.current?.click()}
                                                className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-m3-primary-container/60 text-m3-on-primary-container text-xs font-bold"
                                            >
                                                <Camera className="w-5 h-5" />
                                                Camera
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => galleryInputRef.current?.click()}
                                                className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-m3-secondary-container/70 text-m3-on-secondary-container text-xs font-bold"
                                            >
                                                <ImageIcon className="w-5 h-5" />
                                                Gallery
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowPlusTray(false);
                                                    setShowResourceDrawer(true);
                                                }}
                                                className="flex flex-col items-center gap-1 py-2.5 rounded-2xl bg-m3-tertiary-container/70 text-m3-on-tertiary-container text-xs font-bold"
                                            >
                                                <BookOpen className="w-5 h-5" />
                                                Guide
                                            </button>
                                        </div>

                                        {/* Quick Support Requests / Parent Check-Ins */}
                                        <div className="space-y-1.5">
                                            <p className="text-[10.5px] font-bold uppercase tracking-wider text-m3-on-surface-variant px-1">
                                                {activeThread.is_parent_side ? 'Quick Parent Check-Ins' : 'Discreet Support Requests'}
                                            </p>
                                            <div className="flex flex-wrap gap-1.5">
                                                {activeThread.is_parent_side
                                                    ? PARENT_CHECK_INS.map((item) => (
                                                          <button
                                                              key={item.short}
                                                              type="button"
                                                              onClick={() =>
                                                                  sendMessage({
                                                                      messageType: 'check_in',
                                                                      body: item.body,
                                                                  })
                                                              }
                                                              className="px-3 py-1.5 rounded-full bg-m3-surface-container-low hover:bg-m3-primary-container text-xs font-semibold text-m3-on-surface transition"
                                                          >
                                                              {item.emoji} {item.short}
                                                          </button>
                                                      ))
                                                    : DAUGHTER_SUPPORT_REQUESTS.map((req) => (
                                                          <button
                                                              key={req.category}
                                                              type="button"
                                                              onClick={() =>
                                                                  sendMessage({
                                                                      messageType: 'support_request',
                                                                      requestCategory: req.category,
                                                                      body: req.body,
                                                                  })
                                                              }
                                                              className="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-800 border border-rose-200/70 transition"
                                                          >
                                                              {req.emoji} {req.label}
                                                          </button>
                                                      ))}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Share Learn Guide Drawer */}
                                {showResourceDrawer && (
                                    <div className="bg-white rounded-3xl p-3 border border-m3-outline-variant/60 shadow-lg space-y-2 max-h-56 overflow-y-auto animate-fadeIn">
                                        <div className="flex items-center justify-between px-1">
                                            <span className="text-xs font-bold text-m3-primary">
                                                Share a Verified Learn Guide
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setShowResourceDrawer(false)}
                                                className="p-1 text-m3-on-surface-variant"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                        {shareableResources.map((res) => (
                                            <button
                                                key={res.id}
                                                type="button"
                                                onClick={() =>
                                                    sendMessage({
                                                        messageType: 'shared_resource',
                                                        sharedResourceId: res.id,
                                                        body: `Shared a helpful guide: "${res.title}"`,
                                                    })
                                                }
                                                className="w-full text-left p-2 rounded-xl hover:bg-m3-surface-container-low flex items-center justify-between gap-2"
                                            >
                                                <span className="text-xs font-semibold text-m3-on-surface">
                                                    {res.title}
                                                </span>
                                                <Send className="w-3.5 h-3.5 text-m3-primary shrink-0" />
                                            </button>
                                        ))}
                                    </div>
                                )}

                                {/* Hidden Media Inputs */}
                                <input
                                    ref={cameraInputRef}
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    className="hidden"
                                    onChange={handleMediaPick}
                                />
                                <input
                                    ref={galleryInputRef}
                                    type="file"
                                    accept="image/*,video/*"
                                    className="hidden"
                                    onChange={handleMediaPick}
                                />

                                {/* WhatsApp Recording Bar OR Message Composer Bar */}
                                {isRecording ? (
                                    <div className="flex items-center justify-between bg-m3-primary text-m3-on-primary px-4 py-2.5 rounded-full shadow-sm min-h-[50px]">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-rose-300 animate-ping" />
                                            <span className="text-xs font-bold">Recording voice note</span>
                                            <span className="font-mono text-xs font-bold bg-black/20 px-2 py-0.5 rounded-full">
                                                {formatDuration(recordingTime)}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={cancelVoiceRecording}
                                                className="px-3 py-1 rounded-full bg-black/30 hover:bg-black/45 text-white border border-white/60 text-xs font-bold"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="button"
                                                onClick={stopVoiceRecording}
                                                className="px-3.5 py-1 rounded-full bg-white text-m3-primary text-xs font-bold"
                                            >
                                                Send
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2">
                                        <div className="flex-1 min-w-0 flex items-center gap-1 bg-m3-surface-container-lowest rounded-full px-1.5 py-1 border border-m3-outline-variant/70 shadow-2xs h-[46px]">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setShowPlusTray((v) => !v);
                                                    setShowResourceDrawer(false);
                                                }}
                                                aria-label="Attach media or quick support"
                                                className={`w-9 h-9 rounded-full flex items-center justify-center transition shrink-0 ${
                                                    showPlusTray
                                                        ? 'bg-m3-primary-container text-m3-primary rotate-45'
                                                        : 'text-m3-on-surface-variant hover:bg-m3-surface-container'
                                                }`}
                                            >
                                                <Plus className="w-5 h-5" />
                                            </button>

                                            <input
                                                ref={inputRef}
                                                type="text"
                                                value={draftText}
                                                onChange={(e) => handleDraftChange(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        sendMessage();
                                                    }
                                                }}
                                                placeholder={editingMessage ? 'Edit message...' : 'Message'}
                                                className="flex-1 min-w-0 h-full bg-transparent border-0 text-[15px] leading-none text-m3-on-surface placeholder:text-m3-on-surface-variant focus:ring-0 px-1.5 py-0"
                                            />

                                            {!draftText.trim() && !mediaFile && !editingMessage && (
                                                <button
                                                    type="button"
                                                    onClick={() => cameraInputRef.current?.click()}
                                                    aria-label="Take photo"
                                                    className="w-9 h-9 rounded-full text-m3-on-surface-variant hover:bg-m3-surface-container flex items-center justify-center shrink-0"
                                                >
                                                    <Camera className="w-5 h-5" />
                                                </button>
                                            )}
                                        </div>

                                        {/* WhatsApp Mic ↔ Send Primary Action Button (Exact 46px height match) */}
                                        {draftText.trim() || mediaFile || editingMessage ? (
                                            <button
                                                type="button"
                                                disabled={busySend}
                                                onClick={() => sendMessage()}
                                                aria-label="Send message"
                                                className="w-[46px] h-[46px] rounded-full bg-m3-primary hover:opacity-95 text-m3-on-primary shadow-sm flex items-center justify-center shrink-0 active:scale-95 transition disabled:opacity-50"
                                            >
                                                <Send className="w-5 h-5" strokeWidth={2.2} />
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={startVoiceRecording}
                                                aria-label="Record voice note"
                                                className="w-[46px] h-[46px] rounded-full bg-m3-primary hover:opacity-95 text-m3-on-primary shadow-sm flex items-center justify-center shrink-0 active:scale-95 transition"
                                            >
                                                <Mic className="w-5 h-5" strokeWidth={2.2} />
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </section>
            </div>

            {lightboxSrc && (
                <ImageLightboxModal
                    src={lightboxSrc}
                    alt="Family Connect photo"
                    onClose={() => setLightboxSrc(null)}
                />
            )}
        </MobileAppLayout>
    );
}
