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
} from 'lucide-react';

export default function CompanionDashboard({
    managedChildren = [],
    parentLoginIdentifier = '',
    expectedChildrenCount = null,
    allyArticles = [],
}) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('create_under_15');

    const childForm = useForm({
        tier: 'tier_1_10_14',
        child_name: '',
        child_age: 12,
        has_started_period: true,
        child_code: '',
        luna_ai_level: 'guided',
        emergency_alerts: true,
        tip_sharing: true,
    });

    const claimForm = useForm({
        invite_code: '',
    });

    const generateChildCode = () => {
        const num = Math.floor(100000 + Math.random() * 900000);
        childForm.setData('child_code', String(num));
    };

    const handleCreateChild = (e) => {
        e.preventDefault();
        childForm.post(route('trusted-circle.dependents.store'), {
            preserveScroll: true,
            onSuccess: () => childForm.reset('child_name', 'child_code'),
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
                            View Trackers →
                        </Link>
                    </div>

                    {managedChildren.length === 0 ? (
                        <div className="bg-white/85 rounded-[24px] p-5 text-center space-y-1.5">
                            <Users className="w-7 h-7 text-[#C2B9CE] mx-auto" />
                            <p className="text-xs font-bold text-[#2D2638]">No children linked yet</p>
                            <p className="text-[11px] text-[#7A6F8A]">
                                Create an account below for a child under 15, or enter a share code from a child who already has an account.
                            </p>
                        </div>
                    ) : (
                        managedChildren.map((child) => (
                            <div key={child.connection_id} className="bg-white/85 rounded-[22px] p-4 space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-[#2D2638] truncate">
                                            {child.name}
                                            {child.child_age ? ` · Age ${child.child_age}` : ''}
                                        </p>
                                        <p className="text-[11px] text-[#7A6F8A]">
                                            {!child.cycle_shared
                                                ? 'Cycle dates set to private · Learning & Connect active'
                                                : child.has_started_period
                                                    ? `Next cycle ~${child.days_until_next} days (${child.predicted_start_date})`
                                                    : 'Pre-menarche · Puberty & Learn mode'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <Link
                                            href={`/family-connect?connection=${child.connection_id}`}
                                            className="px-2.5 py-1 rounded-full bg-[#7C3AED] text-white text-[10px] font-bold inline-flex items-center gap-1"
                                        >
                                            <MessageCircle className="w-3 h-3" />
                                            <span>Connect</span>
                                        </Link>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                child.has_started_period
                                                    ? 'bg-purple-50 text-[#7C3AED]'
                                                    : 'bg-slate-100 text-[#5E546B]'
                                            }`}
                                        >
                                            {child.has_started_period ? 'On Cycles' : 'Learning'}
                                        </span>
                                    </div>
                                </div>

                                {child.is_under_15 && parentLoginIdentifier && (
                                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#5E546B] bg-slate-50/90 rounded-xl px-3 py-2">
                                        <KeyRound className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                                        <span className="truncate">
                                            Child signs in with <strong>{parentLoginIdentifier}</strong> + their access code
                                        </span>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>

                {/* 2. ADD UNDER-15 CHILD OR LINK EXISTING CHILD VIA CODE */}
                <div className="bg-white/85 rounded-[24px] p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-2xl">
                        <button
                            type="button"
                            onClick={() => setActiveTab('create_under_15')}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                                activeTab === 'create_under_15' ? 'bg-[#7C3AED] text-white' : 'text-[#5E546B]'
                            }`}
                        >
                            <UserPlus className="w-3.5 h-3.5 shrink-0" />
                            <span>Under 15 Account</span>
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

                    {activeTab === 'create_under_15' ? (
                        <form onSubmit={handleCreateChild} className="space-y-3">
                            <p className="text-[11px] text-[#6E637C] leading-relaxed">
                                Create an account for a child <strong>under 15</strong>. They will sign in on the Login page using your same email/phone (<strong>{parentLoginIdentifier || 'your login'}</strong>) and their personal code as the password.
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
                                    max={14}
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
                                    <p className="text-xs font-bold text-[#2D2638]">Currently on cycles?</p>
                                    <p className="text-[10.5px] text-[#7A6F8A]">
                                        Adds their tracker to your Home sliding cards
                                    </p>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={childForm.data.has_started_period}
                                    onChange={(e) => childForm.setData('has_started_period', e.target.checked)}
                                    className="w-4 h-4 rounded text-[#7C3AED]"
                                />
                            </label>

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

                {/* 3. PARENT GUIDES */}
                {allyArticles.length > 0 && (
                    <div className="space-y-2">
                        <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED] px-1">
                            Parent &amp; Guardian Guides
                        </h3>
                        {allyArticles.slice(0, 3).map((art) => (
                            <Link
                                key={art.id}
                                href={`/learn/article/${art.slug}`}
                                className="block bg-white/85 rounded-[20px] p-3.5"
                            >
                                <p className="text-xs font-bold text-[#2D2638] truncate">{art.title}</p>
                                <p className="text-[11px] text-[#7A6F8A] line-clamp-1 mt-0.5">{art.summary}</p>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
