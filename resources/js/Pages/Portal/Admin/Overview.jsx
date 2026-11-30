import React, { useState } from 'react';
import { Head, Link, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Users,
    Building2,
    ShieldCheck,
    Heart,
    Plus,
    Megaphone,
    Package,
    Coins,
    Layers,
    ChevronRight,
    FileBarChart2,
    Upload,
    CheckCircle2,
    X,
} from 'lucide-react';

export default function AdminOverview({
    kpis = {},
    campaigns = [],
    donations = [],
    hubs = [],
}) {
    const { flash } = usePage().props;
    const [donationTab, setDonationTab] = useState('money');
    const [showCampaignModal, setShowCampaignModal] = useState(false);
    const [showDonationModal, setShowDonationModal] = useState(false);

    const campaignForm = useForm({
        title: '',
        description: '',
        target_amount_zmw: 50000,
        target_girls_count: 250,
        active: true,
    });

    const donationForm = useForm({
        resource_category: 'money',
        donor_name: '',
        donor_email: '',
        donor_phone: '',
        campaign_id: campaigns[0]?.id || '',
        target_hub_id: hubs[0]?.id || '',
        amount_zmw: '',
        girls_supported_count: 1,
        item_description: '',
        quantity: 10,
        unit: 'packs',
        payment_status: 'completed',
    });

    const handleCreateCampaign = (e) => {
        e.preventDefault();
        campaignForm.post(route('portal.admin.campaigns.store'), {
            preserveScroll: true,
            onSuccess: () => {
                campaignForm.reset();
                setShowCampaignModal(false);
            },
        });
    };

    const handleToggleCampaign = (campaign) => {
        router.patch(
            route('portal.admin.campaigns.update', campaign.id),
            {
                title: campaign.title,
                description: campaign.description,
                target_amount_zmw: campaign.target_amount_zmw,
                target_girls_count: campaign.target_girls_count,
                active: !campaign.active,
            },
            { preserveScroll: true }
        );
    };

    const handleLogDonation = (e) => {
        e.preventDefault();
        donationForm.post(route('portal.admin.donations.store'), {
            preserveScroll: true,
            onSuccess: () => {
                donationForm.reset();
                setShowDonationModal(false);
            },
        });
    };

    const filteredDonations = donations.filter((d) => {
        const cat = d.resource_category || 'money';
        return cat === donationTab;
    });

    const statCards = [
        {
            title: 'Girls & Women',
            value: kpis.primary_girls || 0,
            sub: 'Active members',
            icon: Users,
            tint: 'bg-rose-50 text-rose-600',
        },
        {
            title: 'Support Orgs',
            value: kpis.verified_hubs || 0,
            sub: 'Verified hubs',
            icon: Building2,
            tint: 'bg-amber-50 text-amber-600',
        },
        {
            title: 'Pending Review',
            value: kpis.pending_reviews || 0,
            sub: 'Health, Hubs, Courses',
            icon: ShieldCheck,
            tint: 'bg-purple-50 text-[#7C3AED]',
            href: '/portal/admin/review',
        },
        {
            title: 'Funds Raised',
            value: `K${Number(kpis.money_raised_zmw || 0).toLocaleString()}`,
            sub: `${kpis.girls_sponsored || 0} girls · ${kpis.materials_count || 0} items`,
            icon: Heart,
            tint: 'bg-emerald-50 text-emerald-600',
        },
    ];

    return (
        <MobileAppLayout title="Admin Overview" subtitle="Governance, Campaigns & Donations">
            <Head title="Admin Overview - Mwezi" />

            <div className="space-y-4">
                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 1. 2x2 KPI OVERVIEW GRID */}
                <div className="grid grid-cols-2 gap-2.5">
                    {statCards.map((card) => {
                        const Icon = card.icon;
                        const inner = (
                            <div className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2 h-full">
                                <div className="flex items-center justify-between">
                                    <div className={`w-9 h-9 rounded-xl ${card.tint} flex items-center justify-center`}>
                                        <Icon className="w-4 h-4" />
                                    </div>
                                    {card.href && <ChevronRight className="w-4 h-4 text-[#C2B9CE]" />}
                                </div>
                                <div>
                                    <p className="text-lg font-extrabold text-[#2D2638] leading-tight">{card.value}</p>
                                    <p className="text-[11px] font-semibold text-[#5E546B]">{card.title}</p>
                                    <p className="text-[10px] text-[#8A7F99] mt-0.5 truncate">{card.sub}</p>
                                </div>
                            </div>
                        );
                        return card.href ? (
                            <Link key={card.title} href={card.href} className="block active:scale-[0.98] transition">
                                {inner}
                            </Link>
                        ) : (
                            <div key={card.title}>{inner}</div>
                        );
                    })}
                </div>

                {/* 2. QUICK ADMIN ACTIONS */}
                <div className="grid grid-cols-4 gap-2 px-0.5">
                    {[
                        { label: 'Review', href: '/portal/admin/review', icon: ShieldCheck, tint: 'text-[#7C3AED] bg-purple-50' },
                        { label: 'Campaign', onClick: () => setShowCampaignModal(true), icon: Megaphone, tint: 'text-rose-600 bg-rose-50' },
                        { label: 'Donation', onClick: () => setShowDonationModal(true), icon: Plus, tint: 'text-emerald-600 bg-emerald-50' },
                        { label: 'Reports', href: '/portal/admin/reports', icon: FileBarChart2, tint: 'text-amber-600 bg-amber-50' },
                    ].map((act) => {
                        const Icon = act.icon;
                        const content = (
                            <>
                                <div className={`w-11 h-11 rounded-full ${act.tint} border border-white shadow-2xs flex items-center justify-center`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <span className="text-[10.5px] font-semibold text-[#5E546B] truncate max-w-full">{act.label}</span>
                            </>
                        );
                        return act.href ? (
                            <Link key={act.label} href={act.href} className="flex flex-col items-center space-y-1.5 active:scale-95 transition">
                                {content}
                            </Link>
                        ) : (
                            <button key={act.label} type="button" onClick={act.onClick} className="flex flex-col items-center space-y-1.5 active:scale-95 transition">
                                {content}
                            </button>
                        );
                    })}
                </div>

                {/* 3. SETTING UP CAMPAIGNS */}
                <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-bold uppercase tracking-wider text-[#7C3AED]">Campaigns</h2>
                            <p className="text-[11px] text-[#6E637C]">Set up &amp; manage dignity fundraising</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowCampaignModal(true)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-semibold transition active:scale-95"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>New</span>
                        </button>
                    </div>

                    {campaigns.length === 0 ? (
                        <p className="text-xs text-[#8A7F99] text-center py-4">No campaigns yet. Tap &ldquo;New&rdquo; to launch one.</p>
                    ) : (
                        <div className="space-y-2.5">
                            {campaigns.map((camp) => {
                                const pct = camp.target_amount_zmw > 0
                                    ? Math.min(100, Math.round((Number(camp.raised_amount_zmw) / Number(camp.target_amount_zmw)) * 100))
                                    : 0;
                                return (
                                    <div key={camp.id} className="p-3.5 rounded-2xl bg-slate-50/90 border border-slate-100 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-[#2D2638] truncate">{camp.title}</p>
                                                <p className="text-[10.5px] text-[#7A6F8A] line-clamp-1">{camp.description}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleToggleCampaign(camp)}
                                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                                    camp.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                                                }`}
                                            >
                                                {camp.active ? 'Active' : 'Paused'}
                                            </button>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-purple-100 overflow-hidden">
                                            <div className="h-full bg-[#7C3AED] rounded-full" style={{ width: `${pct}%` }} />
                                        </div>
                                        <div className="flex items-center justify-between text-[10.5px] text-[#6E637C] font-medium">
                                            <span>K{Number(camp.raised_amount_zmw || 0).toLocaleString()} / K{Number(camp.target_amount_zmw || 0).toLocaleString()}</span>
                                            <span>{pct}% · Goal {camp.target_girls_count} girls</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* 4. TRACKING DONATIONS (Money | Materials | Other Resources) */}
                <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-bold uppercase tracking-wider text-[#7C3AED]">Donations Tracker</h2>
                            <p className="text-[11px] text-[#6E637C]">Money, materials &amp; other resources</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                donationForm.setData('resource_category', donationTab);
                                setShowDonationModal(true);
                            }}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-purple-50 hover:bg-purple-100 text-[#7C3AED] text-[11px] font-bold transition active:scale-95"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Log</span>
                        </button>
                    </div>

                    {/* 3-Tab Switcher */}
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100/90 rounded-2xl">
                        {[
                            { id: 'money', label: 'Money', icon: Coins },
                            { id: 'materials', label: 'Materials', icon: Package },
                            { id: 'other_resources', label: 'Resources', icon: Layers },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const active = donationTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setDonationTab(tab.id)}
                                    className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition ${
                                        active ? 'bg-white text-[#7C3AED] shadow-2xs' : 'text-[#6E637C]'
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {filteredDonations.length === 0 ? (
                        <p className="text-xs text-[#8A7F99] text-center py-4">
                            No {donationTab.replace('_', ' ')} donations recorded yet.
                        </p>
                    ) : (
                        <div className="space-y-2">
                            {filteredDonations.slice(0, 12).map((d) => (
                                <div key={d.id} className="p-3 rounded-2xl bg-slate-50/90 border border-slate-100 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#2D2638] truncate">{d.donor_name}</p>
                                        <p className="text-[10.5px] text-[#7A6F8A] truncate">
                                            {d.item_description || d.campaign?.title || d.target_hub?.organization_name || d.payment_reference}
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-xs font-extrabold text-[#7C3AED]">
                                            {donationTab === 'money'
                                                ? `K${Number(d.amount_zmw || 0).toLocaleString()}`
                                                : `${d.quantity || 1} ${d.unit || 'units'}`}
                                        </p>
                                        <span className="text-[9.5px] font-bold uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                            {d.payment_status}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL: CREATE CAMPAIGN */}
            {showCampaignModal && (
                <div className="fixed inset-0 z-50 bg-[#2D2638]/40 backdrop-blur-xs flex items-end xl:items-center justify-center p-3">
                    <div className="w-full max-w-md bg-white rounded-[28px] p-5 shadow-2xl space-y-3.5 max-h-[85dvh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-[#2D2638]">Create Sponsorship Campaign</h3>
                            <button type="button" onClick={() => setShowCampaignModal(false)} className="p-1 text-slate-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateCampaign} className="space-y-3">
                            <input
                                type="text"
                                required
                                value={campaignForm.data.title}
                                onChange={(e) => campaignForm.setData('title', e.target.value)}
                                placeholder="Campaign title (e.g. Lusaka Schools Reusable Pad Drive)"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <textarea
                                required
                                rows={3}
                                value={campaignForm.data.description}
                                onChange={(e) => campaignForm.setData('description', e.target.value)}
                                placeholder="Campaign goals & community impact..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[10.5px] font-semibold text-[#5E546B] mb-1">Target (ZMW)</label>
                                    <input
                                        type="number"
                                        min={100}
                                        required
                                        value={campaignForm.data.target_amount_zmw}
                                        onChange={(e) => campaignForm.setData('target_amount_zmw', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10.5px] font-semibold text-[#5E546B] mb-1">Target Girls</label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={campaignForm.data.target_girls_count}
                                        onChange={(e) => campaignForm.setData('target_girls_count', e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={campaignForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold"
                            >
                                {campaignForm.processing ? 'Saving...' : 'Launch Campaign'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: LOG DONATION */}
            {showDonationModal && (
                <div className="fixed inset-0 z-50 bg-[#2D2638]/40 backdrop-blur-xs flex items-end xl:items-center justify-center p-3">
                    <div className="w-full max-w-md bg-white rounded-[28px] p-5 shadow-2xl space-y-3.5 max-h-[85dvh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-[#2D2638]">Log Donation</h3>
                            <button type="button" onClick={() => setShowDonationModal(false)} className="p-1 text-slate-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleLogDonation} className="space-y-3">
                            <select
                                value={donationForm.data.resource_category}
                                onChange={(e) => donationForm.setData('resource_category', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="money">Money (ZMW)</option>
                                <option value="materials">Materials (Pads / Dignity Kits)</option>
                                <option value="other_resources">Other Resources (In-Kind / Logistics)</option>
                            </select>
                            <input
                                type="text"
                                required
                                value={donationForm.data.donor_name}
                                onChange={(e) => donationForm.setData('donor_name', e.target.value)}
                                placeholder="Donor or Organization Name"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            {donationForm.data.resource_category === 'money' ? (
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        required
                                        value={donationForm.data.amount_zmw}
                                        onChange={(e) => donationForm.setData('amount_zmw', e.target.value)}
                                        placeholder="Amount (ZMW)"
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                                    />
                                    <input
                                        type="number"
                                        min={1}
                                        value={donationForm.data.girls_supported_count}
                                        onChange={(e) => donationForm.setData('girls_supported_count', e.target.value)}
                                        placeholder="Girls supported"
                                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                                    />
                                </div>
                            ) : (
                                <>
                                    <input
                                        type="text"
                                        required
                                        value={donationForm.data.item_description}
                                        onChange={(e) => donationForm.setData('item_description', e.target.value)}
                                        placeholder="Item / Resource description (e.g. Reusable pad kits)"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <input
                                            type="number"
                                            min={1}
                                            required
                                            value={donationForm.data.quantity}
                                            onChange={(e) => donationForm.setData('quantity', e.target.value)}
                                            placeholder="Quantity"
                                            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                                        />
                                        <input
                                            type="text"
                                            value={donationForm.data.unit}
                                            onChange={(e) => donationForm.setData('unit', e.target.value)}
                                            placeholder="Unit (packs, boxes, kits)"
                                            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                                        />
                                    </div>
                                </>
                            )}
                            <select
                                value={donationForm.data.target_hub_id}
                                onChange={(e) => donationForm.setData('target_hub_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="">Assign to Support Org (optional)</option>
                                {hubs.map((h) => (
                                    <option key={h.id} value={h.id}>{h.organization_name} ({h.district})</option>
                                ))}
                            </select>
                            <button
                                type="submit"
                                disabled={donationForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold"
                            >
                                {donationForm.processing ? 'Recording...' : 'Record Donation'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}
