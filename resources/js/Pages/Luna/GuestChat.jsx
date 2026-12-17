import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import axios from 'axios';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { MweziMoonIcon, LunaFloralBackdrop } from '@/Components/LunaSideDrawer';
import { useTranslation } from '@/i18n/LanguageContext';
import {
    Sparkles,
    Send,
    ShieldAlert,
    BookOpen,
    ChevronRight,
    Lock,
    X,
    Volume2,
    VolumeX,
    AlertCircle,
    Loader2,
    Globe,
    ArrowRight,
    MapPin,
} from 'lucide-react';

const LANGUAGES = [
    { code: 'en', label: 'EN' },
    { code: 'bem', label: 'BEM' },
    { code: 'nya', label: 'NYA' },
    { code: 'toi', label: 'TOI' },
    { code: 'loz', label: 'LOZ' },
];

// Inline markdown parser matching portal Luna Chat
const formatInline = (text) => {
    if (!text) return '';
    const parts = [];
    let remaining = text;
    let keyIdx = 0;

    const tokenRegex = /(\*\*|__)(.*?)\1|(\*|_)(.*?)\3|(`)(.*?)\5|\[(.*?)\]\((.*?)\)/;

    while (remaining) {
        const match = remaining.match(tokenRegex);
        if (!match) {
            parts.push(remaining);
            break;
        }

        const matchIndex = match.index;
        if (matchIndex > 0) {
            parts.push(remaining.substring(0, matchIndex));
        }

        if (match[2] !== undefined) {
            parts.push(
                <strong key={`b-${keyIdx++}`} className="font-bold text-slate-900">
                    {formatInline(match[2])}
                </strong>
            );
        } else if (match[4] !== undefined) {
            parts.push(
                <em key={`i-${keyIdx++}`} className="italic">
                    {formatInline(match[4])}
                </em>
            );
        } else if (match[6] !== undefined) {
            parts.push(
                <code
                    key={`c-${keyIdx++}`}
                    className="bg-rose-50 text-rose-700 px-1 py-0.5 rounded text-[11px] font-mono border border-rose-100"
                >
                    {match[6]}
                </code>
            );
        } else if (match[7] !== undefined && match[8] !== undefined) {
            parts.push(
                <a
                    key={`a-${keyIdx++}`}
                    href={match[8]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-rose-600 underline hover:text-rose-700 font-medium"
                >
                    {match[7]}
                </a>
            );
        }

        remaining = remaining.substring(matchIndex + match[0].length);
    }

    return parts;
};

// Block markdown renderer matching portal Luna Chat
function FormattedMessage({ content, isUser }) {
    if (!content) return null;
    if (isUser) {
        return <p className="whitespace-pre-wrap break-words">{content}</p>;
    }

    const lines = content.split('\n');
    const elements = [];
    let currentList = null;

    const flushList = () => {
        if (!currentList) return;
        if (currentList.type === 'ul') {
            elements.push(
                <ul key={`ul-${elements.length}`} className="my-1.5 space-y-1 pl-0.5">
                    {currentList.items.map((item, i) => (
                        <li key={i} className="flex items-start text-xs leading-relaxed text-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 mr-2 shrink-0" />
                            <span className="flex-1 min-w-0">{formatInline(item)}</span>
                        </li>
                    ))}
                </ul>
            );
        } else if (currentList.type === 'ol') {
            elements.push(
                <ol key={`ol-${elements.length}`} className="my-1.5 space-y-1 pl-0.5">
                    {currentList.items.map((item, i) => (
                        <li key={i} className="flex items-start text-xs leading-relaxed text-slate-700">
                            <span className="font-bold text-rose-600 mr-2 shrink-0 text-[11px] min-w-[14px]">
                                {i + 1}.
                            </span>
                            <span className="flex-1 min-w-0">{formatInline(item)}</span>
                        </li>
                    ))}
                </ol>
            );
        }
        currentList = null;
    };

    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();

        if (!trimmed) {
            flushList();
            continue;
        }

        const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch) {
            flushList();
            const level = headingMatch[1].length;
            elements.push(
                <div
                    key={`h-${i}`}
                    className={`font-bold mt-2.5 mb-1 ${
                        level === 1
                            ? 'text-sm text-rose-800'
                            : level === 2
                                ? 'text-xs text-rose-700'
                                : 'text-xs text-slate-800'
                    }`}
                >
                    {formatInline(headingMatch[2])}
                </div>
            );
            continue;
        }

        const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
        if (ulMatch) {
            if (currentList && currentList.type !== 'ul') flushList();
            if (!currentList) currentList = { type: 'ul', items: [] };
            currentList.items.push(ulMatch[1]);
            continue;
        }

        const olMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
        if (olMatch) {
            if (currentList && currentList.type !== 'ol') flushList();
            if (!currentList) currentList = { type: 'ol', items: [] };
            currentList.items.push(olMatch[2]);
            continue;
        }

        const quoteMatch = trimmed.match(/^>\s*(.+)$/);
        if (quoteMatch) {
            flushList();
            elements.push(
                <blockquote
                    key={`quote-${i}`}
                    className="border-l-2 border-rose-400 bg-rose-50/60 pl-2.5 py-1 my-1.5 text-xs text-slate-700 italic rounded-r-lg"
                >
                    {formatInline(quoteMatch[1])}
                </blockquote>
            );
            continue;
        }

        flushList();
        elements.push(
            <p key={`p-${i}`} className="text-xs leading-relaxed text-slate-700 my-1 first:mt-0 last:mb-0">
                {formatInline(trimmed)}
            </p>
        );
    }

    flushList();
    return <div className="space-y-1">{elements}</div>;
}

export default function GuestChat({
    suggestedPrompts = [],
    maxMessages = 5,
    remainingMessages: initialRemaining = 5,
}) {
    const { t, locale: appLocale } = useTranslation();
    const [messages, setMessages] = useState([]);
    const [inputText, setInputText] = useState('');
    const [locale, setLocale] = useState(appLocale || 'en');
    const [isSending, setIsSending] = useState(false);
    const [remaining, setRemaining] = useState(initialRemaining);
    const [limitReached, setLimitReached] = useState(initialRemaining <= 0);
    const [errorMsg, setErrorMsg] = useState('');
    const [speakingMsgId, setSpeakingMsgId] = useState(null);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isSending]);

    const toggleSpeechSynthesis = (msgId, text) => {
        if (!('speechSynthesis' in window)) return;

        if (speakingMsgId === msgId) {
            window.speechSynthesis.cancel();
            setSpeakingMsgId(null);
            return;
        }

        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 0.95;
        utterance.pitch = 1.05;
        utterance.onend = () => setSpeakingMsgId(null);
        utterance.onerror = () => setSpeakingMsgId(null);

        setSpeakingMsgId(msgId);
        window.speechSynthesis.speak(utterance);
    };

    const handleSendMessage = async (textToSend = null) => {
        const text = (textToSend !== null ? textToSend : inputText).trim();
        if (!text || isSending || limitReached) return;

        setErrorMsg('');
        const userMsg = {
            id: `guest-user-${Date.now()}`,
            sender: 'user',
            message_text: text,
            safety_flag: 'none',
        };

        const historyPayload = messages.slice(-6).map((m) => ({
            sender: m.sender,
            message_text: m.message_text,
        }));

        setMessages((prev) => [...prev, userMsg]);
        setInputText('');
        setIsSending(true);

        try {
            const { data } = await axios.post('/luna/guest/message', {
                message: text,
                locale,
                history: historyPayload,
            });

            if (data?.luna_message) {
                setMessages((prev) => [
                    ...prev,
                    {
                        ...data.luna_message,
                        escalation: data.escalation || null,
                        referenced_resources: data.referenced_resources || [],
                    },
                ]);
            }
            if (typeof data?.remaining_messages === 'number') {
                setRemaining(data.remaining_messages);
            }
            if (data?.limit_reached) {
                setLimitReached(true);
            }
        } catch (err) {
            const resp = err?.response?.data;
            if (err?.response?.status === 429 && resp?.limit_reached) {
                setLimitReached(true);
                setRemaining(0);
                setErrorMsg(resp.message || 'You have reached the 5-message guest trial limit.');
            } else {
                setErrorMsg(resp?.message || 'Failed to send. Please check your connection.');
            }
        } finally {
            setIsSending(false);
        }
    };

    return (
        <MobileAppLayout
            title="Luna AI"
            backUrl="/explore"
            showNav={false}
            hideHeader={true}
            fullHeight={true}
        >
            <Head title="Luna AI — Guest Trial" />

            <div className="relative flex flex-col h-full w-full min-w-0 overflow-hidden bg-white/80 backdrop-blur-xl">
                <LunaFloralBackdrop />

                {/* PORTAL-STYLE GEMINI MOBILE TOP BAR */}
                <div className="relative z-10 flex items-center justify-between px-4 safe-top pb-2 shrink-0 gap-2">
                    {/* Left: Language Selector Pill */}
                    <div className="h-10 px-2.5 rounded-full bg-white/95 hover:bg-white border border-white shadow-xs flex items-center gap-1 text-[#3C334B]">
                        <Globe className="w-4 h-4 text-[#7C3AED] shrink-0" />
                        <select
                            aria-label="Language"
                            value={locale}
                            onChange={(e) => setLocale(e.target.value)}
                            className="bg-transparent border-0 text-xs font-bold text-[#2D2638] pl-0 pr-5 py-0 focus:ring-0 cursor-pointer"
                        >
                            {LANGUAGES.map((lang) => (
                                <option key={lang.code} value={lang.code}>
                                    {lang.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Center: Luna AI + Remaining Trial Pill */}
                    <div className="px-4 py-1.5 rounded-full bg-white/85 border border-white text-sm font-semibold text-[#2D2638] flex items-center gap-2 shadow-2xs">
                        <span>Luna AI</span>
                        <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-[#7C3AED]">
                            {remaining}/{maxMessages} free
                        </span>
                    </div>

                    {/* Right: Close back to Explore */}
                    <button
                        type="button"
                        onClick={() => router.visit('/explore')}
                        className="w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-white shadow-xs flex items-center justify-center text-[#3C334B] transition active:scale-95 shrink-0"
                        title="Back to Explore"
                        aria-label="Close Luna AI and return to Explore"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* 1. CHAT SCROLL AREA */}
                <div className="relative z-10 flex-1 min-h-0 overflow-y-auto space-y-4 px-4 pt-2 pb-2 hide-scrollbar min-w-0 w-full flex flex-col">
                    {messages.length === 0 ? (
                        /* CENTERED EMPTY STATE WITH MWEZI ICON (IDENTICAL TO PORTAL) */
                        <div className="flex-1 flex flex-col items-center justify-center px-3 text-center">
                            <MweziMoonIcon className="w-14 h-14 mb-4 drop-shadow-sm" />
                            <h1 className="text-[26px] font-semibold tracking-tight text-[#2D2638] leading-snug max-w-[270px]">
                                {t('luna_focus_prompt', 'What should we focus on?')}
                            </h1>
                            <span className="mt-3.5 inline-flex items-center space-x-1 text-[11px] text-[#7A6F8A] bg-white/85 px-3 py-1 rounded-full border border-white">
                                <Lock className="w-3 h-3 shrink-0" />
                                <span>Private Guest Trial · {remaining} of {maxMessages} Free Chats</span>
                            </span>

                            {/* Suggested Prompt Pills */}
                            {suggestedPrompts.length > 0 && (
                                <div className="mt-5 w-full max-w-md flex flex-wrap justify-center gap-2">
                                    {suggestedPrompts.map((prompt, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={limitReached || isSending}
                                            onClick={() => handleSendMessage(prompt)}
                                            className="text-left text-xs font-medium text-[#2D2638] bg-white/90 hover:bg-purple-50 border border-white hover:border-purple-200 px-3.5 py-2 rounded-2xl shadow-2xs transition active:scale-[0.98] disabled:opacity-50"
                                        >
                                            {prompt}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* Subtle Privacy Pill */}
                            <div className="flex justify-center pt-0.5 pb-1">
                                <span className="inline-flex items-center space-x-1 text-[10px] text-[#7A6F8A] bg-white/75 px-2.5 py-0.5 rounded-full font-medium border border-white">
                                    <Lock className="w-2.5 h-2.5 shrink-0" />
                                    <span>Private Guest Session · Not Saved</span>
                                </span>
                            </div>

                            {/* Messages Render */}
                            {messages.map((msg, idx) => {
                                const isUser = msg.sender === 'user';

                                return (
                                    <div
                                        key={msg.id || idx}
                                        className={`flex flex-col w-full min-w-0 ${isUser ? 'items-end' : 'items-start'}`}
                                    >
                                        <div
                                            className={`flex items-start space-x-2 max-w-[90%] min-w-0 ${
                                                isUser ? 'flex-row-reverse space-x-reverse' : ''
                                            }`}
                                        >
                                            {!isUser && (
                                                <div className="w-7 h-7 rounded-full bg-white border border-purple-100 flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                                                    <MweziMoonIcon className="w-4 h-4" />
                                                </div>
                                            )}

                                            <div
                                                className={`px-4 py-3.5 rounded-3xl text-sm leading-relaxed min-w-0 break-words ${
                                                    isUser
                                                        ? 'bg-[#EDE9FE]/95 text-[#2D2638] rounded-tr-md font-medium shadow-2xs'
                                                        : 'bg-white/90 backdrop-blur-md text-[#2D2638] rounded-tl-md border border-white shadow-2xs'
                                                }`}
                                            >
                                                {msg.message_text && (
                                                    <FormattedMessage content={msg.message_text} isUser={isUser} />
                                                )}

                                                {/* Listen / Stop Speech Synthesis */}
                                                {!isUser && msg.message_text && (
                                                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                toggleSpeechSynthesis(msg.id || idx, msg.message_text)
                                                            }
                                                            className="inline-flex items-center space-x-1 text-[10px] font-bold text-[#7C3AED] hover:text-[#6D28D9] transition"
                                                        >
                                                            {speakingMsgId === (msg.id || idx) ? (
                                                                <>
                                                                    <VolumeX className="w-3.5 h-3.5 animate-pulse" />
                                                                    <span>Stop</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Volume2 className="w-3.5 h-3.5" />
                                                                    <span>Listen</span>
                                                                </>
                                                            )}
                                                        </button>
                                                        <span className="text-[9px] text-[#8A7F99] font-medium">
                                                            Grounded AI
                                                        </span>
                                                    </div>
                                                )}

                                                {/* CRITICAL SAFETY ESCALATION CARD */}
                                                {msg.escalation && (
                                                    <div className="mt-3 p-3 bg-m3-error text-m3-on-error rounded-m3-lg-inc space-y-2">
                                                        <div className="flex items-center space-x-2 font-bold text-xs text-white">
                                                            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                                                            <span className="leading-snug">
                                                                {msg.escalation.title || 'Medical Escalation Advice'}
                                                            </span>
                                                        </div>

                                                        <p className="text-xs text-white/95 leading-relaxed">
                                                            {msg.escalation.advice}
                                                        </p>

                                                        {msg.escalation.facility && (
                                                            <div className="text-[11px] text-white/90 bg-white/10 p-2 rounded-xl border border-white/10">
                                                                <p className="font-bold">{msg.escalation.facility}</p>
                                                                {msg.escalation.address && (
                                                                    <p className="text-white/80">
                                                                        {msg.escalation.address}
                                                                        {msg.escalation.phone
                                                                            ? ` • ${msg.escalation.phone}`
                                                                            : ''}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        )}

                                                        {msg.escalation.phone_1 && (
                                                            <div className="pt-1">
                                                                <a
                                                                    href="tel:116"
                                                                    className="block text-center py-2 bg-white text-rose-800 rounded-xl font-bold text-xs hover:bg-rose-50 transition shadow-xs"
                                                                >
                                                                    Call Toll-Free 116 (Childline Zambia)
                                                                </a>
                                                            </div>
                                                        )}

                                                        {msg.escalation.action_url && !msg.escalation.phone_1 && (
                                                            <div className="pt-1">
                                                                <Link
                                                                    href={
                                                                        msg.escalation.action_url === '/support/request'
                                                                            ? '/support/map'
                                                                            : msg.escalation.action_url
                                                                    }
                                                                    className="flex items-center justify-center gap-1.5 py-2 bg-white text-rose-800 rounded-xl font-bold text-xs hover:bg-rose-50 transition shadow-xs"
                                                                >
                                                                    <MapPin className="w-3.5 h-3.5" />
                                                                    <span>
                                                                        {msg.escalation.action_text ||
                                                                            'Find Nearby Health Facility'}
                                                                    </span>
                                                                </Link>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Grounded Resource Reference Pills */}
                                                {msg.referenced_resources?.length > 0 && (
                                                    <div className="mt-3 pt-2 border-t border-slate-100 space-y-1.5">
                                                        <span className="text-[10px] font-bold text-[#7C3AED] uppercase tracking-wider block">
                                                            Verified Knowledge Reference
                                                        </span>
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {msg.referenced_resources.map((ref, rIdx) => (
                                                                <Link
                                                                    key={rIdx}
                                                                    href={`/learn/article/${ref.slug}`}
                                                                    className="inline-flex items-center space-x-1 text-xs font-semibold text-[#2D2638] bg-purple-50 hover:bg-purple-100 border border-purple-100 px-2.5 py-0.5 rounded-full transition"
                                                                >
                                                                    <BookOpen className="w-3 h-3 text-[#7C3AED] shrink-0" />
                                                                    <span className="leading-snug">{ref.title}</span>
                                                                    <ChevronRight className="w-3 h-3 text-[#7A6F8A] shrink-0" />
                                                                </Link>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {isSending && (
                                <div className="flex items-center space-x-2 text-xs text-[#6E637C] py-1 pl-1">
                                    <div className="w-6 h-6 rounded-full bg-white border border-purple-100 flex items-center justify-center animate-pulse shrink-0">
                                        <Sparkles className="w-3.5 h-3.5 text-[#7C3AED]" />
                                    </div>
                                    <span>Luna is thinking...</span>
                                </div>
                            )}
                        </>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                {/* 2. FLOATING GEMINI PILL COMPOSER AT BOTTOM (MATCHING PORTAL) */}
                <div className="relative z-10 space-y-2.5 px-3.5 safe-bottom pt-1 shrink-0 w-full min-w-0">
                    {errorMsg && (
                        <div className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs flex items-center space-x-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {limitReached ? (
                        <div className="bg-white/95 backdrop-blur-2xl rounded-3xl p-4 border border-white shadow-[0_12px_32px_-8px_rgba(124,58,237,0.22)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-0.5">
                                <h2 className="text-sm font-bold text-[#2D2638]">
                                    Free Guest Trial Complete ({maxMessages}/{maxMessages})
                                </h2>
                                <p className="text-xs text-[#6E637C]">
                                    Create a free private account for unlimited Luna AI chats, voice notes, and cycle tracking.
                                </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <Link
                                    href="/register"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-xs transition"
                                >
                                    Sign Up Free
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                                <Link
                                    href="/login"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-purple-50 hover:bg-purple-100 text-[#2D2638] text-xs font-bold transition"
                                >
                                    Sign In
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center space-x-2 bg-white/95 backdrop-blur-2xl px-3.5 py-2.5 min-h-[58px] rounded-full shadow-[0_12px_32px_-8px_rgba(124,58,237,0.22)] border border-white transition w-full min-w-0">
                            <input
                                type="text"
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                                placeholder={t('luna_ask_placeholder', 'Ask Luna')}
                                maxLength={1200}
                                disabled={isSending}
                                className="flex-1 min-w-0 border-0 focus:ring-0 text-[15px] px-2 py-1 text-[#2D2638] placeholder-[#7A6F8A] font-sans bg-transparent"
                            />

                            <button
                                type="button"
                                onClick={() => handleSendMessage()}
                                disabled={!inputText.trim() || isSending}
                                className="w-10 h-10 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm active:scale-95 disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none flex items-center justify-center transition shrink-0"
                                title="Send message"
                                aria-label="Send message"
                            >
                                {isSending ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <Send className="w-[18px] h-[18px]" strokeWidth={2.2} />
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </MobileAppLayout>
    );
}
