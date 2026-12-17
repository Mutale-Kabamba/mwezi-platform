import React, { useEffect, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import axios from 'axios';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import MarkdownRenderer from '@/Components/MarkdownRenderer';
import {
    Sparkles,
    Send,
    ShieldAlert,
    MapPin,
    BookOpen,
    ArrowRight,
    Globe,
    Lock,
    PhoneCall,
} from 'lucide-react';

const LANGUAGES = [
    { code: 'en', label: 'English' },
    { code: 'bem', label: 'Bemba' },
    { code: 'nya', label: 'Nyanja' },
    { code: 'toi', label: 'Tonga' },
    { code: 'loz', label: 'Lozi' },
];

export default function GuestChat({
    suggestedPrompts = [],
    maxMessages = 5,
    remainingMessages: initialRemaining = 5,
}) {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [locale, setLocale] = useState('en');
    const [sending, setSending] = useState(false);
    const [remaining, setRemaining] = useState(initialRemaining);
    const [limitReached, setLimitReached] = useState(initialRemaining <= 0);
    const [errorMsg, setErrorMsg] = useState('');
    const bottomRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, sending]);

    const sendPrompt = async (textToSend) => {
        const trimmed = (textToSend ?? input).trim();
        if (!trimmed || sending || limitReached) return;

        setErrorMsg('');
        const userMsg = {
            id: `guest_user_${Date.now()}`,
            sender: 'user',
            message_text: trimmed,
        };

        const historyPayload = messages.slice(-6).map((m) => ({
            sender: m.sender,
            message_text: m.message_text,
        }));

        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setSending(true);

        try {
            const { data } = await axios.post('/luna/guest/message', {
                message: trimmed,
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
                setErrorMsg(resp?.message || 'Could not reach Luna right now. Please try again in a moment.');
            }
        } finally {
            setSending(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        sendPrompt(input);
    };

    return (
        <MobileAppLayout title="Luna AI (Guest Trial)">
            <Head title="Ask Luna AI — Guest Trial" />

            <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col gap-3">
                {/* Compact Header Strip */}
                <div className="bg-m3-primary-container text-m3-on-primary-container rounded-m3-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-base font-extrabold leading-tight">
                                Ask Luna AI — Menstrual Health Specialist
                            </h1>
                            <p className="text-xs text-m3-on-primary-container/85 flex items-center gap-1.5 mt-0.5">
                                <Lock className="w-3 h-3 shrink-0" />
                                Private guest session · Not saved · {remaining} of {maxMessages} free messages left
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-m3-surface/85 rounded-full px-2.5 py-1 border border-m3-outline-variant">
                        <Globe className="w-3.5 h-3.5 text-m3-primary" />
                        <select
                            aria-label="Language"
                            value={locale}
                            onChange={(e) => setLocale(e.target.value)}
                            className="bg-transparent border-0 text-xs font-bold text-m3-on-surface pr-6 py-0.5 focus:ring-0"
                        >
                            {LANGUAGES.map((lang) => (
                                <option key={lang.code} value={lang.code}>
                                    {lang.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Chat Transcript Container */}
                <div className="bg-m3-surface-container-lowest border border-m3-outline-variant/60 rounded-m3-xl p-4 min-h-[340px] max-h-[55vh] overflow-y-auto space-y-3">
                    {messages.length === 0 ? (
                        <div className="space-y-3 py-2">
                            <p className="text-sm text-m3-on-surface font-semibold">
                                Hi! I&apos;m Luna. Ask me any question about periods, cramps, blood colors, reusable pads, or your cycle:
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {suggestedPrompts.map((prompt, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        disabled={limitReached || sending}
                                        onClick={() => sendPrompt(prompt)}
                                        className="text-left text-xs font-semibold px-3 py-2 rounded-m3-lg bg-m3-surface-container-low text-m3-on-surface border border-m3-outline-variant/70 hover:bg-m3-secondary-container hover:text-m3-on-secondary-container transition-colors disabled:opacity-50"
                                    >
                                        {prompt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        messages.map((msg) => {
                            const isUser = msg.sender === 'user';
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                                >
                                    <div
                                        className={`max-w-[88%] rounded-m3-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                                            isUser
                                                ? 'bg-m3-primary text-m3-on-primary rounded-br-sm'
                                                : 'bg-m3-surface-container text-m3-on-surface rounded-bl-sm'
                                        }`}
                                    >
                                        {isUser ? (
                                            <p className="whitespace-pre-wrap">{msg.message_text}</p>
                                        ) : (
                                            <MarkdownRenderer content={msg.message_text} />
                                        )}
                                    </div>

                                    {/* Safety / Clinical Escalation Card */}
                                    {msg.escalation && (
                                        <div className="max-w-[88%] bg-m3-error-container text-m3-on-error-container rounded-m3-lg p-3 border border-m3-error/30 space-y-1.5 text-xs">
                                            <div className="flex items-center gap-1.5 font-bold">
                                                <ShieldAlert className="w-4 h-4 text-m3-error shrink-0" />
                                                <span>{msg.escalation.title}</span>
                                            </div>
                                            {msg.escalation.facility && (
                                                <p className="font-semibold">{msg.escalation.facility}</p>
                                            )}
                                            {msg.escalation.advice && <p>{msg.escalation.advice}</p>}
                                            {msg.escalation.phone_1 && (
                                                <p className="font-bold flex items-center gap-1">
                                                    <PhoneCall className="w-3.5 h-3.5" />
                                                    {msg.escalation.phone_1}
                                                </p>
                                            )}
                                            {msg.escalation.action_url && (
                                                <Link
                                                    href={msg.escalation.action_url === '/support/request' ? '/support/map' : msg.escalation.action_url}
                                                    className="inline-flex items-center gap-1 font-bold underline pt-0.5"
                                                >
                                                    <MapPin className="w-3.5 h-3.5" />
                                                    {msg.escalation.action_text || 'Find Nearby Support'}
                                                </Link>
                                            )}
                                        </div>
                                    )}

                                    {/* Referenced Learn Articles */}
                                    {Array.isArray(msg.referenced_resources) && msg.referenced_resources.length > 0 && (
                                        <div className="max-w-[88%] flex flex-wrap gap-1.5">
                                            {msg.referenced_resources.map((res) => (
                                                <Link
                                                    key={res.slug}
                                                    href={`/learn/article/${res.slug}`}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container text-[11px] font-bold hover:opacity-90"
                                                >
                                                    <BookOpen className="w-3 h-3" />
                                                    {res.title}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}

                    {sending && (
                        <div className="flex items-center gap-2 text-xs font-semibold text-m3-on-surface-variant px-2">
                            <span className="w-2 h-2 rounded-full bg-m3-primary animate-pulse" />
                            Luna is typing...
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                {errorMsg && (
                    <div className="rounded-m3-lg bg-m3-error-container text-m3-on-error-container px-3.5 py-2.5 text-xs font-semibold">
                        {errorMsg}
                    </div>
                )}

                {/* Trial Limit Banner OR Message Input */}
                {limitReached ? (
                    <div className="bg-m3-secondary-container text-m3-on-secondary-container rounded-m3-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                            <h2 className="text-sm font-extrabold">
                                Free Guest Trial Complete ({maxMessages}/{maxMessages})
                            </h2>
                            <p className="text-xs text-m3-on-secondary-container/85">
                                Create a free, private Mwezi account for unlimited Luna AI chats, voice notes, saved history, and cycle reminders.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <Link
                                href="/register"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold"
                            >
                                Sign Up Free
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                                href="/login"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-m3-surface text-m3-on-surface text-xs font-bold border border-m3-outline-variant"
                            >
                                Sign In
                            </Link>
                        </div>
                    </div>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="flex items-center gap-2 bg-m3-surface-container-lowest border border-m3-outline-variant rounded-full pl-4 pr-1.5 py-1.5"
                    >
                        <input
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask Luna a menstruation or cycle question..."
                            maxLength={1200}
                            disabled={sending}
                            className="flex-1 bg-transparent border-0 text-sm text-m3-on-surface placeholder:text-m3-on-surface-variant focus:ring-0"
                        />
                        <button
                            type="submit"
                            disabled={sending || !input.trim()}
                            aria-label="Send message to Luna"
                            className="w-10 h-10 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0 hover:opacity-95 disabled:opacity-40 transition-opacity"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                    </form>
                )}
            </div>
        </MobileAppLayout>
    );
}
