import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import {
    Building2,
    Check,
    ChevronLeft,
    ChevronRight,
    Clock,
    Package,
    ShieldCheck,
} from 'lucide-react';

export default function RequestSupplies({ hubs = [], defaultHubId = null }) {
    const { t } = useTranslation();
    const [step, setStep] = useState(1);

    const { data, setData, post, processing, errors } = useForm({
        request_type: 'emergency_kit',
        assigned_hub_id: defaultHubId || (hubs[0]?.id || ''),
        urgency: 'immediate_emergency',
        delivery_method: 'hub_pickup',
        discreet_location_notes: '',
    });

    const submitRequest = (e) => {
        e.preventDefault();
        post(route('support.request.store'));
    };

    const packageOptions = [
        {
            type: 'emergency_kit',
            title: 'Emergency Dignity Kit',
            badge: 'Immediate Help',
            desc: '2 quick-absorb pads, sanitizing wet wipes, and a discreet carry pouch for sudden cycles.',
            urgency: 'immediate_emergency',
            validity: 'Voucher valid 72 hours',
        },
        {
            type: 'free_monthly_pack',
            title: 'Monthly Disposable Pad Pack (10 count)',
            badge: 'Monthly Supply',
            desc: 'Ultra-thin winged pads for full school-day protection. 1 pack per 21 days fair-use quota.',
            urgency: 'within_24h',
            validity: null,
        },
        {
            type: 'affordable_order',
            title: 'Mwezi Reusable Pad Pack (Set of 4)',
            badge: 'Sustainable · 2 Yrs',
            desc: 'Breathable 4-layer cotton reusable pads with leakproof wings and washing soap.',
            urgency: 'standard',
            validity: null,
        },
    ];

    const stepsMeta = [
        { id: 1, label: 'Package' },
        { id: 2, label: 'Hub' },
        { id: 3, label: 'Privacy' },
    ];

    return (
        <MobileAppLayout
            title={t('request_supplies_title', 'Request Supplies')}
            subtitle="Free & discreet dignity packs"
            backUrl="/support"
        >
            <Head title="Request Emergency Supplies - Mwezi" />

            <div className="space-y-3.5 pb-6">
                {/* Compact M3 Expressive Segmented Stepper */}
                <nav aria-label="Request progress" className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-m3-surface-container">
                    {stepsMeta.map((s) => {
                        const isActive = step === s.id;
                        const isDone = step > s.id;
                        return (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => s.id < step && setStep(s.id)}
                                disabled={s.id > step}
                                className={`min-h-9 px-2.5 rounded-full text-m3-label-m flex items-center justify-center gap-1.5 transition-all duration-m3-short ease-m3-spatial ${
                                    isActive
                                        ? 'bg-m3-primary text-m3-on-primary shadow-2xs'
                                        : isDone
                                            ? 'bg-m3-primary-container text-m3-on-primary-container'
                                            : 'text-m3-on-surface-variant'
                                }`}
                            >
                                <span
                                    className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                        isActive
                                            ? 'bg-m3-on-primary/20 text-m3-on-primary'
                                            : isDone
                                                ? 'bg-m3-primary text-m3-on-primary'
                                                : 'bg-m3-outline-variant text-m3-on-surface-variant'
                                    }`}
                                >
                                    {isDone ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : s.id}
                                </span>
                                <span>{s.label}</span>
                            </button>
                        );
                    })}
                </nav>

                <form onSubmit={submitRequest} className="space-y-3">
                    {/* STEP 1: SELECT PACKAGE */}
                    {step === 1 && (
                        <div className="space-y-2.5">
                            <div className="px-1">
                                <h2 className="text-m3-title-m text-m3-on-surface">
                                    Select what you need
                                </h2>
                                <p className="text-m3-body-s text-m3-on-surface-variant">
                                    All dignity packages are free and donor-subsidized.
                                </p>
                            </div>

                            {errors.request_type && (
                                <div className="p-3 rounded-m3-lg bg-m3-error-container text-m3-on-error-container text-m3-body-s font-medium">
                                    <span className="font-bold block mb-0.5">Quota notice</span>
                                    {errors.request_type}
                                </div>
                            )}

                            <div className="space-y-2" role="radiogroup" aria-label="Supply package options">
                                {packageOptions.map((pkg) => {
                                    const selected = data.request_type === pkg.type;
                                    return (
                                        <button
                                            key={pkg.type}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            onClick={() => {
                                                setData({
                                                    ...data,
                                                    request_type: pkg.type,
                                                    urgency: pkg.urgency,
                                                });
                                            }}
                                            className={`w-full text-left p-3.5 rounded-m3-lg-inc border transition-all duration-m3-short ease-m3-standard active:scale-[0.99] space-y-1.5 ${
                                                selected
                                                    ? 'bg-m3-primary-container text-m3-on-primary-container border-m3-primary'
                                                    : 'bg-m3-surface-container-low text-m3-on-surface border-m3-outline-variant/70 hover:bg-m3-surface-container'
                                            }`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-start gap-2 min-w-0">
                                                    <span
                                                        className={`w-8 h-8 rounded-m3-md flex items-center justify-center shrink-0 mt-0.5 ${
                                                            selected
                                                                ? 'bg-m3-primary text-m3-on-primary'
                                                                : 'bg-m3-surface-container-high text-m3-primary'
                                                        }`}
                                                    >
                                                        <Package className="w-4 h-4" />
                                                    </span>
                                                    <div className="min-w-0">
                                                        <h3 className="text-m3-title-s leading-snug">
                                                            {pkg.title}
                                                        </h3>
                                                        <span
                                                            className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-m3-label-s ${
                                                                selected
                                                                    ? 'bg-m3-surface-container-lowest text-m3-primary'
                                                                    : 'bg-m3-secondary-container text-m3-on-secondary-container'
                                                            }`}
                                                        >
                                                            {pkg.badge}
                                                        </span>
                                                    </div>
                                                </div>
                                                <span
                                                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                                        selected
                                                            ? 'bg-m3-primary text-m3-on-primary'
                                                            : 'border-2 border-m3-outline'
                                                    }`}
                                                >
                                                    {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                                                </span>
                                            </div>

                                            <p
                                                className={`text-m3-body-s leading-snug ${
                                                    selected ? 'text-m3-on-primary-container/85' : 'text-m3-on-surface-variant'
                                                }`}
                                            >
                                                {pkg.desc}
                                            </p>

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                                                <span className="text-m3-label-s text-m3-tertiary font-semibold">
                                                    Free · Donor subsidized
                                                </span>
                                                {pkg.validity && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-m3-xs bg-m3-tertiary-container text-m3-on-tertiary-container text-m3-label-s">
                                                        <Clock className="w-3 h-3 shrink-0" />
                                                        <span>{pkg.validity}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => setStep(2)}
                                className="w-full min-h-11 px-5 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-[0.98] transition-all duration-m3-short ease-m3-spatial flex items-center justify-center gap-1"
                            >
                                <span>Continue to choose hub</span>
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    )}

                    {/* STEP 2: SELECT DISTRIBUTION HUB */}
                    {step === 2 && (
                        <div className="space-y-2.5">
                            <div className="px-1">
                                <h2 className="text-m3-title-m text-m3-on-surface">
                                    Choose collection hub
                                </h2>
                                <p className="text-m3-body-s text-m3-on-surface-variant">
                                    Pick the school, clinic, or community hub closest to you.
                                </p>
                            </div>

                            {hubs.length === 0 ? (
                                <div className="p-5 rounded-m3-lg-inc bg-m3-surface-container-low text-center text-m3-body-m text-m3-on-surface-variant">
                                    No verified hubs available yet.
                                </div>
                            ) : (
                                <div className="space-y-2" role="radiogroup" aria-label="Distribution hubs">
                                    {hubs.map((hub) => {
                                        const selected = parseInt(data.assigned_hub_id, 10) === hub.id;
                                        return (
                                            <button
                                                key={hub.id}
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                onClick={() => setData('assigned_hub_id', hub.id)}
                                                className={`w-full text-left p-3 rounded-m3-lg-inc border transition-all duration-m3-short active:scale-[0.99] space-y-1 ${
                                                    selected
                                                        ? 'bg-m3-primary-container text-m3-on-primary-container border-m3-primary'
                                                        : 'bg-m3-surface-container-low text-m3-on-surface border-m3-outline-variant/70 hover:bg-m3-surface-container'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Building2 className="w-4 h-4 text-m3-primary shrink-0" />
                                                        <h3 className="text-m3-title-s leading-snug break-words">
                                                            {hub.organization_name}
                                                        </h3>
                                                    </div>
                                                    <span className="shrink-0 px-2 py-0.5 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container text-m3-label-s">
                                                        In Stock
                                                    </span>
                                                </div>
                                                <p
                                                    className={`text-m3-body-s leading-snug ${
                                                        selected ? 'text-m3-on-primary-container/85' : 'text-m3-on-surface-variant'
                                                    }`}
                                                >
                                                    {hub.address}
                                                </p>
                                                <div className="flex flex-wrap items-center justify-between gap-1 text-m3-label-s opacity-85 pt-0.5">
                                                    <span>{hub.operating_hours}</span>
                                                    <span className="font-semibold">{hub.contact_phone}</span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            <div className="flex items-center gap-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="min-h-11 px-4 rounded-full bg-m3-surface-container-high text-m3-on-surface text-m3-label-l inline-flex items-center gap-1 active:scale-95 transition"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                    <span>Back</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStep(3)}
                                    className="flex-1 min-h-11 px-5 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-[0.98] transition-all duration-m3-short ease-m3-spatial inline-flex items-center justify-center gap-1"
                                >
                                    <span>Delivery &amp; privacy</span>
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: METHOD, NOTES & CONFIRMATION */}
                    {step === 3 && (
                        <div className="space-y-2.5">
                            <div className="px-1">
                                <h2 className="text-m3-title-m text-m3-on-surface">
                                    Discreet pickup &amp; voucher
                                </h2>
                                <p className="text-m3-body-s text-m3-on-surface-variant">
                                    Choose how to collect your supplies with full privacy.
                                </p>
                            </div>

                            <div className="p-3 rounded-m3-lg-inc bg-m3-surface-container-low border border-m3-outline-variant/60 space-y-2">
                                <span className="block text-m3-label-m text-m3-on-surface-variant">
                                    Collection preference
                                </span>
                                {[
                                    {
                                        id: 'hub_pickup',
                                        title: 'Discreet Hub Front Desk Pickup',
                                        desc: 'Show your voucher code to the focal teacher or matron without questions.',
                                    },
                                    {
                                        id: 'school_focal_point',
                                        title: 'School Matron / Teacher Drop',
                                        desc: 'Left quietly at your designated school safe room.',
                                    },
                                    {
                                        id: 'discreet_community_drop',
                                        title: 'Community Safe Space Drop',
                                        desc: 'Wrapped parcel ready at the community center.',
                                    },
                                ].map((method) => {
                                    const selected = data.delivery_method === method.id;
                                    return (
                                        <button
                                            key={method.id}
                                            type="button"
                                            onClick={() => setData('delivery_method', method.id)}
                                            className={`w-full p-3 rounded-m3-md text-left border transition-all duration-m3-short flex items-start justify-between gap-2 ${
                                                selected
                                                    ? 'bg-m3-secondary-container text-m3-on-secondary-container border-m3-secondary'
                                                    : 'bg-m3-surface text-m3-on-surface border-m3-outline-variant/70 hover:bg-m3-surface-container'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <span className="block text-m3-title-s leading-snug">{method.title}</span>
                                                <span className="block text-m3-body-s opacity-80 leading-snug mt-0.5">
                                                    {method.desc}
                                                </span>
                                            </div>
                                            <span
                                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                                    selected
                                                        ? 'bg-m3-secondary text-m3-on-secondary'
                                                        : 'border-2 border-m3-outline'
                                                }`}
                                            >
                                                {selected && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="p-3 rounded-m3-lg-inc bg-m3-surface-container-low border border-m3-outline-variant/60 space-y-1.5">
                                <label
                                    htmlFor="discreet-hub-note"
                                    className="flex items-center justify-between gap-2 text-m3-label-m text-m3-on-surface"
                                >
                                    <span>Optional note for hub matron</span>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container text-m3-label-s shrink-0">
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>Encrypted</span>
                                    </span>
                                </label>
                                <textarea
                                    id="discreet-hub-note"
                                    value={data.discreet_location_notes}
                                    onChange={(e) => setData('discreet_location_notes', e.target.value)}
                                    rows="2"
                                    placeholder="e.g. Will collect during 13:00 lunch break from Sister Mary."
                                    className="w-full p-2.5 bg-m3-surface border border-m3-outline-variant rounded-m3-md text-m3-body-m text-m3-on-surface placeholder:text-m3-on-surface-variant focus:border-m3-primary focus:ring-2 focus:ring-m3-primary/20"
                                />
                            </div>

                            <div className="flex items-center gap-2 pt-0.5">
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="min-h-11 px-4 rounded-full bg-m3-surface-container-high text-m3-on-surface text-m3-label-l inline-flex items-center gap-1 active:scale-95 transition"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                    <span>Back</span>
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="flex-1 min-h-11 px-5 rounded-full bg-m3-primary text-m3-on-primary text-m3-label-l hover:opacity-95 active:scale-[0.98] transition-all duration-m3-short ease-m3-spatial disabled:opacity-50"
                                >
                                    {processing ? 'Submitting...' : 'Confirm & Generate Voucher'}
                                </button>
                            </div>
                        </div>
                    )}
                </form>
            </div>
        </MobileAppLayout>
    );
}
