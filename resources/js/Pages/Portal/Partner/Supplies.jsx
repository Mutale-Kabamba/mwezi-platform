import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Package,
    Gift,
    CheckCircle2,
    Search,
} from 'lucide-react';

export default function PartnerSupplies({ hub = null, requests = [], incomingDonations = [] }) {
    const { flash } = usePage().props;
    const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === 'dropoffs'
        ? 'dropoffs'
        : 'requests';
    const [activeTab, setActiveTab] = useState(initialTab);
    const [searchCode, setSearchCode] = useState('');
    const [confirmingId, setConfirmingId] = useState(null);

    const handleUpdateRequest = (requestId, status) => {
        router.post(route('portal.partner.fulfill', requestId), { status }, { preserveScroll: true });
    };

    const handleConfirmDropoff = (donationId) => {
        setConfirmingId(donationId);
        router.post(
            route('portal.partner.donations.confirm', donationId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setConfirmingId(null),
            }
        );
    };

    const q = searchCode.trim().toLowerCase();
    const filteredRequests = q
        ? requests.filter(
            (r) =>
                r.request_code?.toLowerCase().includes(q) ||
                r.user?.name?.toLowerCase().includes(q) ||
                r.request_type?.toLowerCase().includes(q)
        )
        : requests;

    const filteredDonations = q
        ? incomingDonations.filter(
            (d) =>
                (d.dropoff_code || '').toLowerCase().includes(q) ||
                (d.donor_name || '').toLowerCase().includes(q) ||
                (d.item_description || '').toLowerCase().includes(q)
        )
        : incomingDonations;

    const awaitingCount = incomingDonations.filter((d) => d.dropoff_status === 'awaiting_dropoff').length;

    return (
        <MobileAppLayout
            title="Supplies & Drop-Offs"
            subtitle={hub?.organization_name || 'Distribution Queue'}
        >
            <Head title="Supplies & Drop-Offs - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 2-Tab Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/80 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => setActiveTab('requests')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'requests' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                        }`}
                    >
                        <Package className="w-3.5 h-3.5" />
                        <span>Requests ({requests.length})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('dropoffs')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            activeTab === 'dropoffs' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                        }`}
                    >
                        <Gift className="w-3.5 h-3.5" />
                        <span>Drop-Offs ({awaitingCount})</span>
                    </button>
                </div>

                {/* Search by Code or Name */}
                <div className="relative">
                    <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        value={searchCode}
                        onChange={(e) => setSearchCode(e.target.value)}
                        placeholder={activeTab === 'requests' ? 'Search MWEZI-REQ code or recipient...' : 'Search MWZ-DROP code or donor...'}
                        className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs"
                    />
                </div>

                {/* TAB 1: INCOMING SUPPLY REQUESTS */}
                {activeTab === 'requests' && (
                    <div className="space-y-2.5">
                        {filteredRequests.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center space-y-1">
                                <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
                                <p className="text-xs font-bold text-[#2D2638]">No matching supply requests</p>
                                <p className="text-[11px] text-[#7A6F8A]">Incoming requests for your hub will appear here.</p>
                            </div>
                        ) : (
                            filteredRequests.map((req) => (
                                <div key={req.id} className="bg-white/85 rounded-[22px] p-4 space-y-2.5">
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-mono text-[11px] font-extrabold text-[#2D2638] bg-purple-100/80 px-2.5 py-0.5 rounded-full">
                                                {req.request_code}
                                            </span>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                                                    req.urgency === 'immediate_emergency'
                                                        ? 'bg-rose-100 text-rose-700'
                                                        : 'bg-slate-100 text-[#5E546B]'
                                                }`}
                                            >
                                                {req.urgency?.replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                                                req.status === 'fulfilled'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : req.status === 'ready_for_pickup'
                                                    ? 'bg-sky-100 text-sky-800'
                                                    : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {req.status?.replace(/_/g, ' ')}
                                        </span>
                                    </div>

                                    <div>
                                        <p className="text-xs font-bold text-[#2D2638] capitalize">
                                            {req.request_type?.replace(/_/g, ' ')}
                                        </p>
                                        <p className="text-[11px] text-[#6E637C] mt-0.5">
                                            Recipient: <strong className="text-[#2D2638]">{req.user?.name || 'Member'}</strong> ·{' '}
                                            <span className="capitalize">{req.delivery_method?.replace(/_/g, ' ')}</span>
                                        </p>
                                    </div>

                                    {req.discreet_location_notes && (
                                        <p className="text-[11px] text-[#5E546B] italic bg-slate-50 p-2.5 rounded-2xl">
                                            Note: &ldquo;{req.discreet_location_notes}&rdquo;
                                        </p>
                                    )}

                                    {req.status !== 'fulfilled' && (
                                        <div className="flex items-center gap-2 pt-1">
                                            {req.status !== 'ready_for_pickup' && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleUpdateRequest(req.id, 'ready_for_pickup')}
                                                    className="flex-1 py-2.5 px-3 bg-[#7C3AED] text-white rounded-full text-xs font-bold active:scale-95 transition"
                                                >
                                                    Mark Ready
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateRequest(req.id, 'fulfilled')}
                                                className="flex-1 py-2.5 px-3 bg-emerald-600 text-white rounded-full text-xs font-bold active:scale-95 transition"
                                            >
                                                Mark Fulfilled
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 2: INCOMING PHYSICAL DONOR DROP-OFFS */}
                {activeTab === 'dropoffs' && (
                    <div className="space-y-2.5">
                        {filteredDonations.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center space-y-1">
                                <Gift className="w-7 h-7 text-[#8A7F99] mx-auto" />
                                <p className="text-xs font-bold text-[#2D2638]">No incoming drop-offs yet</p>
                                <p className="text-[11px] text-[#7A6F8A]">
                                    Physical materials pledged for this hub on /sponsor will appear here for confirmation.
                                </p>
                            </div>
                        ) : (
                            filteredDonations.map((don) => {
                                const isConfirmed = don.dropoff_status === 'confirmed' || don.payment_status === 'completed';
                                return (
                                    <div key={don.id} className="bg-white/85 rounded-[22px] p-4 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2 flex-wrap">
                                            <span className="font-mono text-[11px] font-extrabold text-[#2D2638] bg-purple-100/80 px-2.5 py-0.5 rounded-full">
                                                {don.dropoff_code || don.payment_reference}
                                            </span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                                                    isConfirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                {isConfirmed ? 'Confirmed & Synced' : 'Awaiting Drop-Off'}
                                            </span>
                                        </div>

                                        <div>
                                            <p className="text-xs font-bold text-[#2D2638]">
                                                {don.quantity || 1} {don.unit || 'items'} · {don.item_description}
                                            </p>
                                            <p className="text-[11px] text-[#6E637C] mt-0.5">
                                                Donor: <strong className="text-[#2D2638]">{don.donor_name}</strong>
                                                {don.donor_phone ? ` · ${don.donor_phone}` : ''}
                                            </p>
                                            {don.campaign?.title && (
                                                <p className="text-[10.5px] text-[#7C3AED] font-semibold mt-0.5">
                                                    Campaign: {don.campaign.title}
                                                </p>
                                            )}
                                        </div>

                                        {!isConfirmed && (
                                            <button
                                                type="button"
                                                disabled={confirmingId === don.id}
                                                onClick={() => handleConfirmDropoff(don.id)}
                                                className="w-full py-2.5 px-3 bg-emerald-600 text-white rounded-full text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-60"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                <span>{confirmingId === don.id ? 'Confirming...' : 'Confirm Drop-Off Received'}</span>
                                            </button>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
