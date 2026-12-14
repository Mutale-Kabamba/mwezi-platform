import React, { useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Users,
    Calendar,
    KeyRound,
    UserPlus,
    Link2,
    CheckCircle2,
    Lock,
    Sparkles,
    MessageCircle,
    Pencil,
    X,
} from 'lucide-react';

export default function CompanionDashboard({
    managedChildren = [],
    parentLoginIdentifier = '',
    expectedChildrenCount = null,
    allyArticles = [],
}) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('create_15_below');
    const [editingChild, setEditingChild] = useState(null);

    const childForm = useForm({
        tier: 'tier_1_10_14',
        child_name: '',
        child_age: 12,
        has_started_period: true,
        is_first_year_menarche: true,
        last_period_start: '',
        average_cycle_length: 30,
        average_period_length: 5,
        preferred_product_type: 'disposable_pads',
        child_code: '',
        luna_ai_level: 'guided',
        emergency_alerts: true,
        tip_sharing: true,
    });

    const editForm = useForm({
        child_name: '',
        child_age: 12,
        child_code: '',
        has_started_period: false,
        is_first_year_menarche: true,
        last_period_start: '',
        average_cycle_length: 30,
        average_period_length: 5,
        preferred_product_type: 'disposable_pads',
        luna_ai_level: 'guided',
        emergency_alerts: true,
        share_calendar_dates: true,
    });

    const claimForm = useForm({
        invite_code: '',
    });

    const generateChildCode = () => {
        const num = Math.floor(100000 + Math.random() * 900000);
        childForm.setData('child_code', String(num));
    };

    const generateEditCode = () => {
        const num = Math.floor(100000 + Math.random() * 900000);
        editForm.setData('child_code', String(num));
    };

    const openEditModal = (child) => {
        setEditingChild(child);
        editForm.setData({
            child_name: child.name || '',
            child_age: child.child_age || 12,
            child_code: '',
            has_started_period: Boolean(child.has_started_period),
            is_first_year_menarche: Boolean(child.is_first_year_menarche ?? true),
            last_period_start: child.last_period_start || '',
            average_cycle_length: child.average_cycle_length || 30,
            average_period_length: child.average_period_length || 5,
            preferred_product_type: child.preferred_product_type || 'disposable_pads',
            luna_ai_level: child.luna_ai_level || 'guided',
            emergency_alerts: Boolean(child.emergency_alerts ?? true),
            share_calendar_dates: Boolean(child.normalized_permissions?.share_calendar_dates ?? (child.persona !== 'male_parent')),
        });
    };

    const handleCreateChild = (e) => {
        e.preventDefault();
        childForm.post(route('trusted-circle.dependents.store'), {
            preserveScroll: true,
            onSuccess: () => childForm.reset('child_name', 'child_code', 'last_period_start'),
        });
    };

    const handleUpdateChild = (e) => {
        e.preventDefault();
        if (!editingChild) return;
        editForm.patch(route('trusted-circle.dependents.update', editingChild.connection_id), {
            preserveScroll: true,
            onSuccess: () => {
                setEditingChild(null);
                editForm.reset('child_code');
            },
        });
    };

    const handleClaimCode = (e) => {
        e.preventDefault();
        claimForm.post(route('trusted-circle.claim'), {
            preserveScroll: true,
            onSuccess: () => claimForm.reset('invite_code'),
        });
    };

    return (
        <MobileAppLayout
            title="Manage Children"
            subtitle={expectedChildrenCount ? `${managedChildren.length} of ${expectedChildrenCount} children linked` : 'Family & Child Accounts'}
        >
            <Head title="Manage Children - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-start gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 1. LINKED CHILDREN LIST */}
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between px-1">
                        <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                            Your Children ({managedChildren.length})
                        </h2>
                        <Link href="/dashboard" className="text-[11px] font-bold text-[#7C3AED]">
                            Dashboard →
                        </Link>
                    </div>

                    {managedChildren.length === 0 ? (
                        <div className="bg-white/85 rounded-[24px] p-5 text-center space-y-1.5">
                            <Users className="w-7 h-7 text-[#C2B9CE] mx-auto" />
                            <p className="text-xs font-bold text-[#2D2638]">No children linked yet</p>
                            <p className="text-[11px] text-[#7A6F8A]">
                                Create an account below for a child aged 15 &amp; below, or enter a share code from an older child.
                            </p>
                        </div>
                    ) : (
                        managedChildren.map((child) => {
                            const canManageChild = Boolean(child.is_15_or_below || child.is_under_15);
                            return (
                                <div key={child.connection_id} className="bg-white/85 rounded-[22px] p-4 space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-[#2D2638] leading-snug break-words">
                                                {child.name}
                                                {child.child_age ? ` · Age ${child.child_age}` : ''}
                                            </p>
                                            <p className="text-[11px] text-[#7A6F8A]">
                                                {!child.cycle_shared
                                                    ? 'Cycle dates set to private · Learning & Connect active'
                                                    : child.has_started_period
                                                        ? `Next cycle ~${child.days_until_next} days (${child.predicted_start_date})`
                                                        : 'Pre-menarche · Preparing for first period'}
                                            </p>
                                        </div>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                child.has_started_period
                                                    ? 'bg-purple-50 text-[#7C3AED]'
                                                    : 'bg-slate-100 text-[#5E546B]'
                                            }`}
                                        >
                                            {child.has_started_period ? 'On Cycles' : 'Pre-Cycle'}
                                        </span>
                                    </div>

                                    {canManageChild && parentLoginIdentifier && (
                                        <div className="flex items-center gap-1.5 text-[10.5px] text-[#5E546B] bg-slate-50/90 rounded-xl px-3 py-2">
                                            <KeyRound className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                                            <span className="leading-snug break-words">
                                                Signs in with <strong>{parentLoginIdentifier}</strong> + personal code
                                            </span>
                                        </div>
                                    )}

                                    {/* Actions Row: Manage Details & First Cycle (for <= 15) + Connect */}
                                    <div className="flex items-center gap-2 pt-0.5">
                                        {canManageChild && (
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(child)}
                                                className="flex-1 py-2 px-3 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition"
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                                <span>Manage Details &amp; Cycle</span>
                                            </button>
                                        )}
                                        <Link
                                            href={`/family-connect?connection=${child.connection_id}`}
                                            className="py-2 px-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 transition"
                                        >
                                            <MessageCircle className="w-3.5 h-3.5" />
                                            <span>Connect</span>
                                        </Link>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* 2. ADD CHILD (15 & BELOW) OR LINK EXISTING CHILD VIA CODE */}
                <div className="bg-white/85 rounded-[24px] p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-2xl">
                        <button
                            type="button"
                            onClick={() => setActiveTab('create_15_below')}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                                activeTab === 'create_15_below' ? 'bg-[#7C3AED] text-white' : 'text-[#5E546B]'
                            }`}
                        >
                            <UserPlus className="w-3.5 h-3.5 shrink-0" />
                            <span>Age 15 &amp; Below</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('link_code')}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                                activeTab === 'link_code' ? 'bg-[#7C3AED] text-white' : 'text-[#5E546B]'
                            }`}
                        >
                            <Link2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Link With Code</span>
                        </button>
                    </div>

                    {activeTab === 'create_15_below' ? (
                        <form onSubmit={handleCreateChild} className="space-y-3">
                            <p className="text-[11px] text-[#6E637C] leading-relaxed">
                                Create an account for a child aged <strong>15 &amp; below</strong>. They sign in using your email/phone (<strong>{parentLoginIdentifier || 'your login'}</strong>) and their personal code as the password.
                            </p>

                            <div className="grid grid-cols-3 gap-2">
                                <input
                                    type="text"
                                    required
                                    value={childForm.data.child_name}
                                    onChange={(e) => childForm.setData('child_name', e.target.value)}
                                    placeholder="Child's Name"
                                    className="col-span-2 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                />
                                <input
                                    type="number"
                                    required
                                    min={8}
                                    max={15}
                                    value={childForm.data.child_age}
                                    onChange={(e) => childForm.setData('child_age', Number(e.target.value))}
                                    placeholder="Age"
                                    className="min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-center"
                                />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-bold text-[#4A4158]">
                                        Child Access Code (used as password)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={generateChildCode}
                                        className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#7C3AED]"
                                    >
                                        <Sparkles className="w-3 h-3" />
                                        <span>Auto-generate</span>
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    required
                                    minLength={4}
                                    maxLength={12}
                                    value={childForm.data.child_code}
                                    onChange={(e) => childForm.setData('child_code', e.target.value.replace(/\s+/g, ''))}
                                    placeholder="e.g. 482910"
                                    className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-white"
                                />
                                {childForm.errors.child_code && (
                                    <p className="text-[11px] text-rose-600 mt-1">{childForm.errors.child_code}</p>
                                )}
                            </div>

                            <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-purple-50/70 border border-purple-100 cursor-pointer">
                                <div>
                                    <p className="text-xs font-bold text-[#2D2638]">Has started her period?</p>
                                    <p className="text-[10.5px] text-[#7A6F8A]">
                                        You can record or update her first cycle anytime
                                    </p>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={childForm.data.has_started_period}
                                    onChange={(e) => childForm.setData('has_started_period', e.target.checked)}
                                    className="w-4 h-4 rounded text-[#7C3AED]"
                                />
                            </label>

                            {childForm.data.has_started_period && (
                                <div>
                                    <label className="block text-[11px] font-bold text-[#4A4158] mb-1">
                                        First / Most Recent Period Start Date (Optional)
                                    </label>
                                    <input
                                        type="date"
                                        value={childForm.data.last_period_start}
                                        onChange={(e) => childForm.setData('last_period_start', e.target.value)}
                                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                    />
                                </div>
                            )}

                            <select
                                value={childForm.data.luna_ai_level}
                                onChange={(e) => childForm.setData('luna_ai_level', e.target.value)}
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="guided">Luna AI: Guided (Age-Appropriate)</option>
                                <option value="restricted">Luna AI: Restricted (Basic FAQ)</option>
                                <option value="full">Luna AI: Full Access</option>
                            </select>

                            <button
                                type="submit"
                                disabled={childForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                            >
                                {childForm.processing ? 'Creating...' : 'Create Child Account'}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleClaimCode} className="space-y-3">
                            <p className="text-[11px] text-[#6E637C] leading-relaxed">
                                If your child already has a Mwezi account, ask them to share their invite code from their Trusted Circle screen and enter it below.
                            </p>
                            <input
                                type="text"
                                required
                                value={claimForm.data.invite_code}
                                onChange={(e) => claimForm.setData('invite_code', e.target.value.toUpperCase().trim())}
                                placeholder="Enter Share Code (e.g. MWZ-XXXX)"
                                className="w-full min-w-0 px-4 py-3 rounded-xl border border-slate-200 text-xs font-mono font-bold tracking-wider uppercase bg-white"
                            />
                            {claimForm.errors.invite_code && (
                                <p className="text-[11px] text-rose-600">{claimForm.errors.invite_code}</p>
                            )}
                            <button
                                type="submit"
                                disabled={claimForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                            >
                                {claimForm.processing ? 'Linking...' : 'Link Child Account'}
                            </button>
                        </form>
                    )}

                    <p className="flex items-center justify-center gap-1.5 text-[10.5px] text-[#7A6F8A] pt-1">
                        <Lock className="w-3 h-3" />
                        <span>Private diary notes remain hidden to protect your child&apos;s trust</span>
                    </p>
                </div>

                {/* 3. RECOMMENDED PARENT GUIDE */}
                {allyArticles.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                                Parent &amp; Guardian Guide
                            </h3>
                            <Link href="/learn" className="text-[11px] font-bold text-[#7C3AED]">
                                View more →
                            </Link>
                        </div>
                        {allyArticles.slice(0, 1).map((art) => (
                            <Link
                                key={art.id}
                                href={`/learn/article/${art.slug}`}
                                className="block bg-white/85 rounded-[20px] p-3.5"
                            >
                                <p className="text-xs font-bold text-[#2D2638] leading-snug">{art.title}</p>
                                <p className="text-[11px] text-[#7A6F8A] leading-snug mt-0.5">{art.summary}</p>
                            </Link>
                        ))}
                    </div>
                )}
            </div>

            {/* MANAGE CHILD (15 & BELOW) MODAL: DETAILS, ACCESS CODE & FIRST CYCLE */}
            {editingChild && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D2638]/45 backdrop-blur-xs p-0 sm:p-4">
                    <div className="bg-white w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 max-h-[88dvh] overflow-y-auto space-y-4 shadow-2xl hide-scrollbar">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div>
                                <h3 className="text-sm font-bold text-[#2D2638]">
                                    Manage {editingChild.name} (Age 15 &amp; Below)
                                </h3>
                                <p className="text-[11px] text-[#7A6F8A]">
                                    Update profile details, access code &amp; first-cycle setup
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingChild(null)}
                                className="p-1.5 rounded-full hover:bg-slate-100 text-[#5E546B]"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleUpdateChild} className="space-y-3.5">
                            {/* Name & Age */}
                            <div className="grid grid-cols-3 gap-2">
                                <div className="col-span-2">
                                    <label className="block text-[10.5px] font-bold text-[#4A4158] mb-1">Child&apos;s Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={editForm.data.child_name}
                                        onChange={(e) => editForm.setData('child_name', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10.5px] font-bold text-[#4A4158] mb-1">Age (8–15)</label>
                                    <input
                                        type="number"
                                        required
                                        min={8}
                                        max={15}
                                        value={editForm.data.child_age}
                                        onChange={(e) => editForm.setData('child_age', Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-center"
                                    />
                                </div>
                            </div>

                            {/* Optional Access Code Reset */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[10.5px] font-bold text-[#4A4158]">
                                        Reset Child Access Code (leave blank to keep current)
                                    </label>
                                    <button
                                        type="button"
                                        onClick={generateEditCode}
                                        className="inline-flex items-center gap-1 text-[10px] font-bold text-[#7C3AED]"
                                    >
                                        <Sparkles className="w-3 h-3" />
                                        <span>Generate</span>
                                    </button>
                                </div>
                                <input
                                    type="text"
                                    minLength={4}
                                    maxLength={12}
                                    value={editForm.data.child_code}
                                    onChange={(e) => editForm.setData('child_code', e.target.value.replace(/\s+/g, ''))}
                                    placeholder="Keep unchanged"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                                />
                                {editForm.errors.child_code && (
                                    <p className="text-[11px] text-rose-600 mt-1">{editForm.errors.child_code}</p>
                                )}
                            </div>

                            {/* First Cycle / Menarche Section */}
                            <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-3">
                                <label className="flex items-center justify-between gap-2 cursor-pointer">
                                    <div>
                                        <p className="text-xs font-bold text-[#2D2638]">Has started her period (First Cycle)?</p>
                                        <p className="text-[10px] text-[#7A6F8A]">Turn on when her first period arrives</p>
                                    </div>
                                    <input
                                        type="checkbox"
                                        checked={editForm.data.has_started_period}
                                        onChange={(e) => editForm.setData('has_started_period', e.target.checked)}
                                        className="w-4 h-4 rounded text-[#7C3AED]"
                                    />
                                </label>

                                {editForm.data.has_started_period && (
                                    <div className="space-y-2.5 pt-2 border-t border-purple-100">
                                        <div>
                                            <label className="block text-[10.5px] font-bold text-[#4A4158] mb-1">
                                                First / Latest Period Start Date
                                            </label>
                                            <input
                                                type="date"
                                                value={editForm.data.last_period_start}
                                                onChange={(e) => editForm.setData('last_period_start', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                        </div>

                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="block text-[10px] font-bold text-[#4A4158] mb-1">
                                                    Cycle Length (days)
                                                </label>
                                                <input
                                                    type="number"
                                                    min={18}
                                                    max={60}
                                                    value={editForm.data.average_cycle_length}
                                                    onChange={(e) => editForm.setData('average_cycle_length', Number(e.target.value))}
                                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold text-[#4A4158] mb-1">
                                                    Period Days
                                                </label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={14}
                                                    value={editForm.data.average_period_length}
                                                    onChange={(e) => editForm.setData('average_period_length', Number(e.target.value))}
                                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[10.5px] font-bold text-[#4A4158] mb-1">
                                                Preferred Menstrual Supplies
                                            </label>
                                            <select
                                                value={editForm.data.preferred_product_type}
                                                onChange={(e) => editForm.setData('preferred_product_type', e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                <option value="disposable_pads">Disposable Sanitary Pads</option>
                                                <option value="reusable_pads">Reusable Cloth Pads</option>
                                                <option value="both">Both Disposable &amp; Reusable</option>
                                                <option value="need_supplies">Needs Free Supplies Support</option>
                                            </select>
                                        </div>

                                        <label className="flex items-center justify-between gap-2 text-xs text-[#2D2638] pt-0.5 cursor-pointer">
                                            <span className="text-[11px] font-medium">In first 1–2 years of menstruation</span>
                                            <input
                                                type="checkbox"
                                                checked={editForm.data.is_first_year_menarche}
                                                onChange={(e) => editForm.setData('is_first_year_menarche', e.target.checked)}
                                                className="w-4 h-4 rounded text-[#7C3AED]"
                                            />
                                        </label>

                                        <label className="flex items-center justify-between gap-2 text-xs text-[#2D2638] cursor-pointer">
                                            <span className="text-[11px] font-medium">Show period calendar on my dashboard</span>
                                            <input
                                                type="checkbox"
                                                checked={editForm.data.share_calendar_dates}
                                                onChange={(e) => editForm.setData('share_calendar_dates', e.target.checked)}
                                                className="w-4 h-4 rounded text-[#7C3AED]"
                                            />
                                        </label>
                                    </div>
                                )}
                            </div>

                            {/* Luna AI Safeguard */}
                            <div>
                                <label className="block text-[10.5px] font-bold text-[#4A4158] mb-1">
                                    Luna AI Safeguarding Mode
                                </label>
                                <select
                                    value={editForm.data.luna_ai_level}
                                    onChange={(e) => editForm.setData('luna_ai_level', e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                >
                                    <option value="guided">Guided (Age-Appropriate Education)</option>
                                    <option value="restricted">Restricted (Basic Hygiene FAQ)</option>
                                    <option value="full">Full Adolescent Support</option>
                                </select>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setEditingChild(null)}
                                    className="px-4 py-2.5 rounded-full bg-slate-100 text-[#5E546B] text-xs font-bold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="flex-1 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold disabled:opacity-50"
                                >
                                    {editForm.processing ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}
