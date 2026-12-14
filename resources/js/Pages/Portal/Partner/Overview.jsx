import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { getPartnerRoleLabel } from '@/constants/partnerRoles';
import {
    Building2,
    Package,
    CheckCircle2,
    AlertTriangle,
    MapPin,
    ChevronRight,
    Layers,
    ShieldCheck,
    Clock,
} from 'lucide-react';

export default function PartnerOverview({
    hub = null,
    kpis = {},
    urgentRequests = [],
    awaitingDropoffs = [],
}) {
    const { flash } = usePage().props;
    const isVerified = hub?.verification_status === 'verified';

    const quickActions = [
        { label: 'Supplies', href: '/portal/partner/supplies', icon: Package, tint: 'bg-rose-50 text-rose-600' },
        { label: 'Drop-Offs', href: '/portal/partner/supplies?tab=dropoffs', icon: CheckCircle2, tint: 'bg-purple-50 text-[#7C3AED]' },
        { label: 'Stock', href: '/portal/partner/stock', icon: Layers, tint: 'bg-emerald-50 text-emerald-600' },
        { label: 'Hub Map', href: '/support/map', icon: MapPin, tint: 'bg-amber-50 text-amber-600' },
    ];

    const handleConfirmDropoff = (donationId) => {
        router.post(route('portal.partner.donations.confirm', donationId), {}, { preserveScroll: true });
    };

    const handleQuickFulfill = (requestId, status) => {
        router.post(route('portal.partner.fulfill', requestId), { status }, { preserveScroll: true });
    };

    return (
        <MobileAppLayout
            title="Hub Overview"
            subtitle={hub?.organization_name || 'Support Organization Portal'}
        >
            <Head title="Support Organization Overview - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* VERIFICATION & HUB STATUS BANNER */}
                <div className="bg-white/85 rounded-[24px] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                                <Building2 className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#2D2638] leading-snug break-words">
                                    {hub?.organization_name || 'Register Your Support Organization'}
                                </p>
                                <p className="text-[11px] text-[#7A6F8A] leading-snug break-words">
                                    {hub ? `${hub.district || ''}${hub.district && hub.province ? ', ' : ''}${hub.province || ''}` : 'Add your hub details to appear on the Locator Map'}
                                </p>
                            </div>
                        </div>
                        <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                isVerified
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                            }`}
                        >
                            {isVerified ? 'Verified' : (hub?.verification_status || 'Setup')}
                        </span>
                    </div>

                    {hub && (hub.primary_role || (Array.isArray(hub.core_services) && hub.core_services.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {hub.primary_role && (
                                <span className="px-2.5 py-1 rounded-full bg-purple-100 text-[#7C3AED] text-[10.5px] font-bold">
                                    {getPartnerRoleLabel(hub.primary_role) || hub.primary_role}
                                </span>
                            )}
                            {(hub.core_services || []).slice(0, 3).map((srv) => (
                                <span
                                    key={srv}
                                    className="px-2.5 py-1 rounded-full bg-slate-100 text-[#4A4158] text-[10.5px] font-semibold"
                                >
                                    {srv}
                                </span>
                            ))}
                            {(hub.core_services || []).length > 3 && (
                                <Link
                                    href="/portal/partner/hub"
                                    className="text-[10.5px] font-bold text-[#7C3AED] px-1"
                                >
                                    +{hub.core_services.length - 3} more
                                </Link>
                            )}
                        </div>
                    )}

                    {!hub && (
                        <Link
                            href="/portal/partner/hub"
                            className="block w-full py-2.5 text-center rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                        >
                            Complete Hub Registration
                        </Link>
                    )}

                    {hub && !isVerified && (
                        <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-amber-50 text-amber-800 text-[11px]">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>Pending Admin verification. Keep your stock &amp; hub hours up to date.</span>
                        </div>
                    )}
                </div>

                {/* 4 KPI CARDS */}
                <div className="grid grid-cols-2 gap-2.5">
                    <Link href="/portal/partner/supplies" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Pending Requests</span>
                        <span className="text-2xl font-black text-rose-600 block">{kpis.pending_requests || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">Awaiting pickup</span>
                    </Link>

                    <Link href="/portal/partner/supplies" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Fulfilled</span>
                        <span className="text-2xl font-black text-emerald-600 block">{kpis.fulfilled_requests || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">Girls supported</span>
                    </Link>

                    <Link href="/portal/partner/supplies?tab=dropoffs" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Donor Drop-Offs</span>
                        <span className="text-2xl font-black text-[#7C3AED] block">{kpis.awaiting_dropoffs || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">{kpis.confirmed_dropoffs || 0} confirmed</span>
                    </Link>

                    <Link href="/portal/partner/stock" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Total Pads Stock</span>
                        <span className="text-2xl font-black text-[#2D2638] block">
                            {(kpis.free_pads_qty || 0) + (kpis.reusable_pads_stock || 0)}
                        </span>
                        <span className="text-[10px] text-[#8A7F99] block">{kpis.emergency_kits_qty || 0} emergency kits</span>
                    </Link>
                </div>

                {/* QUICK ACTIONS */}
                <div className="grid grid-cols-4 gap-2 px-1">
                    {quickActions.map((act) => {
                        const Icon = act.icon;
                        return (
                            <Link
                                key={act.label}
                                href={act.href}
                                className="flex flex-col items-center gap-1.5 py-2 rounded-2xl active:scale-95 transition"
                            >
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-2xs ${act.tint}`}>
                                    <Icon className="w-5 h-5" />
                                </div>
                                <span className="text-[11px] font-bold text-[#4A4158]">{act.label}</span>
                            </Link>
                        );
                    })}
                </div>

                {/* AWAITING DONOR DROP-OFFS PREVIEW */}
                {awaitingDropoffs.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                                Awaiting Donor Drop-Offs ({awaitingDropoffs.length})
                            </h3>
                            <Link href="/portal/partner/supplies?tab=dropoffs" className="text-[11px] font-bold text-[#7C3AED]">
                                View all →
                            </Link>
                        </div>
                        {awaitingDropoffs.map((don) => (
                            <div key={don.id} className="bg-white/85 rounded-[22px] p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-100 text-[#7C3AED]">
                                        {don.dropoff_code || don.payment_reference}
                                    </span>
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                                        Awaiting Drop-Off
                                    </span>
                                </div>
                                <p className="text-xs font-bold text-[#2D2638]">
                                    {don.quantity || 1} {don.unit || 'items'} · {don.item_description}
                                </p>
                                <p className="text-[11px] text-[#7A6F8A]">Donor: {don.donor_name}</p>
                                <button
                                    type="button"
                                    onClick={() => handleConfirmDropoff(don.id)}
                                    className="w-full py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold"
                                >
                                    Confirm Drop-Off &amp; Sync Stock
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* URGENT SUPPLY REQUESTS PREVIEW */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                            Active Supply Requests
                        </h3>
                        <Link href="/portal/partner/supplies" className="text-[11px] font-bold text-[#7C3AED] inline-flex items-center">
                            <span>Queue</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>

                    {urgentRequests.length === 0 ? (
                        <div className="bg-white/85 rounded-[22px] p-5 text-center space-y-1">
                            <ShieldCheck className="w-6 h-6 text-emerald-500 mx-auto" />
                            <p className="text-xs font-bold text-[#2D2638]">All requests caught up</p>
                            <p className="text-[11px] text-[#7A6F8A]">New girl supply requests will appear here.</p>
                        </div>
                    ) : (
                        urgentRequests.map((req) => (
                            <div key={req.id} className="bg-white/85 rounded-[22px] p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-100 text-[#2D2638]">
                                        {req.request_code}
                                    </span>
                                    {req.urgency === 'immediate_emergency' && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                                            <AlertTriangle className="w-3 h-3" />
                                            Emergency
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs font-bold text-[#2D2638] capitalize">
                                    {req.request_type?.replace(/_/g, ' ')} · {req.user?.name || 'Member'}
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                    {req.status !== 'ready_for_pickup' && (
                                        <button
                                            type="button"
                                            onClick={() => handleQuickFulfill(req.id, 'ready_for_pickup')}
                                            className="flex-1 py-2 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                                        >
                                            Mark Ready
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleQuickFulfill(req.id, 'fulfilled')}
                                        className="flex-1 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold"
                                    >
                                        Mark Fulfilled
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </MobileAppLayout>
    );
}
