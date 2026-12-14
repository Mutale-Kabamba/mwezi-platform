import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { X, Lock } from 'lucide-react';
import { queueCycleLog } from '@/utils/offlineCycleSync';

const FLOW_TOP_ROW = [
    { id: 'none', label: 'None' },
    { id: 'spotting', label: 'Spotting' },
    { id: 'light', label: 'Light' },
];

const FLOW_BOTTOM_ROW = [
    { id: 'medium', label: 'Medium' },
    { id: 'heavy', label: 'Heavy' },
];

const PRIMARY_SYMPTOMS = ['Cramps', 'Headache', 'Bloating', 'Fatigue', 'Nausea'];
const EXTRA_SYMPTOMS = ['Backache', 'Tender Breasts', 'Acne', 'Dizziness', 'Chills'];
const PRIMARY_MOODS = ['Happy', 'Calm', 'Tired', 'Anxious'];
const EXTRA_MOODS = ['Sensitive', 'Irritable', 'Confident', 'Energetic'];

export function formatCheckInDateLabel(ymd) {
    if (!ymd) return '';
    const clean = String(ymd).split('T')[0].split(' ')[0];
    const parts = clean.split('-');
    if (parts.length === 3) {
        const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        if (!Number.isNaN(dt.getTime())) {
            return dt.toLocaleDateString('en-GB', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });
        }
    }
    return clean;
}

export function DailyCheckInForm({
    loggedDate,
    initialFlow = 'none',
    initialSymptoms = [],
    initialMoods = [],
    initialNotes = '',
    onSaved = null,
    redirectTo = null,
}) {
    const [flow, setFlow] = useState(initialFlow || 'none');
    const [flowColor, setFlowColor] = useState('');
    const [symptoms, setSymptoms] = useState(Array.isArray(initialSymptoms) ? initialSymptoms : []);
    const [moods, setMoods] = useState(Array.isArray(initialMoods) ? initialMoods : []);
    const [notes, setNotes] = useState(initialNotes || '');
    const [showAllSymptoms, setShowAllSymptoms] = useState(
        Array.isArray(initialSymptoms) && initialSymptoms.some((s) => EXTRA_SYMPTOMS.includes(s))
    );
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setFlow(initialFlow || 'none');
        const initSyms = Array.isArray(initialSymptoms) ? initialSymptoms : [];
        setSymptoms(initSyms);
        setMoods(Array.isArray(initialMoods) ? initialMoods : []);
        setNotes(initialNotes || '');
        setShowAllSymptoms(initSyms.some((s) => EXTRA_SYMPTOMS.includes(s)));
    }, [loggedDate, initialFlow, initialSymptoms, initialMoods, initialNotes]);

    const toggleItem = (list, setList, value) => {
        setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);

        const payload = {
            logged_date: loggedDate || new Date().toISOString().split('T')[0],
            flow_intensity: flow,
            flow_color: flowColor || null,
            symptoms,
            moods,
            pad_changes_count: 0,
            private_notes: notes.trim() || null,
        };

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
            queueCycleLog(payload);
            setSaving(false);
            onSaved?.(payload, true);
            if (redirectTo) {
                router.visit(redirectTo);
            }
            return;
        }

        router.post(route('cycle.log.store'), payload, {
            preserveScroll: !redirectTo,
            onSuccess: () => {
                setSaving(false);
                onSaved?.(payload, false);
                if (redirectTo) {
                    router.visit(redirectTo);
                }
            },
            onError: () => setSaving(false),
            onFinish: () => setSaving(false),
        });
    };

    const visibleMoods = Array.from(
        new Set([...PRIMARY_MOODS, ...moods.filter((m) => EXTRA_MOODS.includes(m))])
    );

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            {/* 1. Flow Intensity */}
            <div className="space-y-2.5">
                <p className="text-sm font-bold text-[#1F182B]">How is your flow today?</p>
                <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                        {FLOW_TOP_ROW.map((item) => {
                            const active = flow === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setFlow(item.id)}
                                    className={`py-2.5 px-3 rounded-full text-xs font-semibold border transition active:scale-95 ${
                                        active
                                            ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-xs'
                                            : 'bg-[#F7F4FC] text-[#241C33] border-[#EAE3F5] hover:border-purple-200'
                                    }`}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                    <div className="flex items-center justify-center gap-2">
                        {FLOW_BOTTOM_ROW.map((item) => {
                            const active = flow === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setFlow(item.id)}
                                    className={`w-[36%] py-2.5 px-3 rounded-full text-xs font-semibold border transition active:scale-95 ${
                                        active
                                            ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-xs'
                                            : 'bg-[#F7F4FC] text-[#241C33] border-[#EAE3F5] hover:border-purple-200'
                                    }`}
                                >
                                    {item.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* 1.5 Flow / Cervical Fluid Color */}
            <div className="space-y-2">
                <div>
                    <p className="text-sm font-bold text-[#1F182B]">Flow or fluid color</p>
                    <p className="text-[11px] text-[#7A6F8A] mt-0.5">Optional — helps match your biological cycle phase.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {[
                        { id: 'bright_red', label: 'Bright Red', hex: '#DC2626' },
                        { id: 'pink', label: 'Pink', hex: '#F472B6' },
                        { id: 'brown_dark', label: 'Brown / Dark', hex: '#5C2C29' },
                        { id: 'clear_stretchy', label: 'Clear Stretchy', hex: '#E0F2FE' },
                        { id: 'creamy_white', label: 'Creamy White', hex: '#F3EFE6' },
                        { id: 'thick_yellowish', label: 'Thick Yellowish', hex: '#FDE68A' },
                        { id: 'dry_sticky', label: 'Dry / Sticky', hex: '#E5D5C5' },
                    ].map((opt) => {
                        const active = flowColor === opt.id;
                        return (
                            <button
                                key={opt.id}
                                type="button"
                                onClick={() => setFlowColor(active ? '' : opt.id)}
                                className={`inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-full text-[11px] font-semibold border transition active:scale-95 ${
                                    active
                                        ? 'bg-m3-primary text-m3-on-primary border-m3-primary'
                                        : 'bg-m3-surface-container-low text-m3-on-surface border-m3-outline-variant/70'
                                }`}
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                    style={{ backgroundColor: opt.hex }}
                                />
                                <span>{opt.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 2. Symptoms */}
            <div className="space-y-2.5">
                <div>
                    <p className="text-sm font-bold text-[#1F182B]">Any symptoms today?</p>
                    <p className="text-[11.5px] text-[#7A6F8A] mt-0.5">
                        Select all that apply. You can skip this.
                    </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                    {PRIMARY_SYMPTOMS.map((sym) => {
                        const active = symptoms.includes(sym);
                        return (
                            <button
                                key={sym}
                                type="button"
                                onClick={() => toggleItem(symptoms, setSymptoms, sym)}
                                className={`py-2 px-2.5 rounded-full text-xs font-semibold border transition active:scale-95 text-center leading-tight ${
                                    active
                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                        : 'bg-[#F7F4FC] text-[#241C33] border-[#EAE3F5]'
                                }`}
                            >
                                {sym}
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => setShowAllSymptoms((v) => !v)}
                        className="py-2 px-2.5 rounded-full text-xs font-bold bg-[#F3ECFF] text-[#7C3AED] border border-transparent transition active:scale-95"
                    >
                        {showAllSymptoms ? 'Less' : '+ View all'}
                    </button>
                </div>

                {showAllSymptoms && (
                    <div className="flex flex-wrap gap-2 pt-1">
                        {EXTRA_SYMPTOMS.map((sym) => {
                            const active = symptoms.includes(sym);
                            return (
                                <button
                                    key={sym}
                                    type="button"
                                    onClick={() => toggleItem(symptoms, setSymptoms, sym)}
                                    className={`py-2 px-3 rounded-full text-xs font-semibold border transition active:scale-95 ${
                                        active
                                            ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                            : 'bg-[#F7F4FC] text-[#241C33] border-[#EAE3F5]'
                                    }`}
                                >
                                    {sym}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* 3. Mood */}
            <div className="space-y-2.5">
                <p className="text-sm font-bold text-[#1F182B]">How are you feeling?</p>
                <div className="grid grid-cols-4 gap-2">
                    {visibleMoods.map((mood) => {
                        const active = moods.includes(mood);
                        return (
                            <button
                                key={mood}
                                type="button"
                                onClick={() => toggleItem(moods, setMoods, mood)}
                                className={`py-2 px-2 rounded-full text-xs font-semibold border transition active:scale-95 text-center leading-tight ${
                                    active
                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                        : 'bg-[#F7F4FC] text-[#241C33] border-[#EAE3F5]'
                                }`}
                            >
                                {mood}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* 4. Additional Notes */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <label htmlFor="daily-checkin-notes" className="text-sm font-bold text-[#1F182B]">
                        Additional notes
                    </label>
                    <span className="text-xs font-semibold text-[#7C3AED]">Optional</span>
                </div>
                <input
                    id="daily-checkin-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Anything you'd like to remember?"
                    className="w-full min-w-0 px-4 py-3 rounded-2xl bg-[#F7F4FC] border border-[#EAE3F5] text-xs text-[#241C33] placeholder:text-[#8A7F99] focus:outline-none focus:bg-white focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-200/70 transition"
                />
            </div>

            {/* Save CTA + Privacy Footer */}
            <div className="space-y-2.5 pt-1">
                <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold shadow-sm transition active:scale-[0.99] disabled:opacity-60"
                >
                    {saving ? 'Saving...' : 'Save Check-in'}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#7A6F8A]">
                    <Lock className="w-3 h-3 text-[#7A6F8A]" />
                    <span>Your information is private</span>
                </p>
            </div>
        </form>
    );
}

export default function DailyCheckInModal({
    open,
    onClose,
    loggedDate,
    initialFlow = 'none',
    initialSymptoms = [],
    initialMoods = [],
    initialNotes = '',
    onSaved = null,
}) {
    useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose?.();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    if (!open || typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] bg-[#1F182B]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fadeIn"
            onClick={onClose}
        >
            <div
                className="bg-white w-full max-w-[420px] rounded-t-[32px] sm:rounded-[32px] max-h-[92dvh] overflow-y-auto px-6 pt-5 pb-6 shadow-2xl hide-scrollbar"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                        <h2 className="text-[22px] font-extrabold tracking-tight text-[#1F182B] leading-tight">
                            Daily Check-in
                        </h2>
                        <p className="text-xs font-semibold text-[#7A6F8A] mt-0.5">
                            {formatCheckInDateLabel(loggedDate)}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 -mr-1.5 rounded-full text-[#7A6F8A] hover:bg-slate-100 transition"
                        aria-label="Close Daily Check-in"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="pt-4">
                    <DailyCheckInForm
                        loggedDate={loggedDate}
                        initialFlow={initialFlow}
                        initialSymptoms={initialSymptoms}
                        initialMoods={initialMoods}
                        initialNotes={initialNotes}
                        onSaved={(payload, offline) => {
                            onSaved?.(payload, offline);
                            onClose?.();
                        }}
                    />
                </div>
            </div>
        </div>,
        document.body
    );
}
