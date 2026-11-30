import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    HeartPulse,
    Search,
    CheckCircle2,
    Shield,
    AlertTriangle,
} from 'lucide-react';

export default function ReviewerCare({ referrals = [] }) {
    const { flash } = usePage().props;
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const handleUpdateStatus = (referralId, status) => {
        router.patch(
            route('portal.reviewer.referrals.update', referralId),
            { status },
            { preserveScroll: true }
        );
    };

    const filtered = referrals.filter((r) => {
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!search.trim()) return true;
        const q = search.trim().toLowerCase();
        return (
            r.voucher_code.toLowerCase().includes(q) ||
            (r.patient_name || '').toLowerCase().includes(q) ||
            (r.referral_reason_category || '').toLowerCase().includes(q)
        );
    });

    return (
        <MobileAppLayout title="Clinical Care" subtitle="Referral Vouchers & Triage">
            <Head title="Clinical Care & Referrals - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* Search & Status Filter */}
                <div className="space-y-2.5">
                    <div className="relative">
                        <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Lookup MWZ-CLINIC voucher or reason..."
                            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs"
                        />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {[
                            { id: 'all', label: 'All' },
                            { id: 'generated', label: 'Generated' },
                            { id: 'appointment_requested', label: 'Appointment' },
                            { id: 'completed', label: 'Completed' },
                        ].map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => setStatusFilter(f.id)}
                                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition ${
                                    statusFilter === f.id
                                        ? 'bg-[#7C3AED] text-white'
                                        : 'bg-white/80 text-[#5E546B]'
                                }`}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* REFERRAL VOUCHERS LIST */}
                {filtered.length === 0 ? (
                    <div className="bg-white/85 rounded-3xl p-6 text-center space-y-1">
                        <HeartPulse className="w-7 h-7 text-[#8A7F99] mx-auto" />
                        <p className="text-xs font-bold text-[#2D2638]">No clinical referrals found</p>
                        <p className="text-[11px] text-[#7A6F8A]">Patient vouchers generated from Luna AI or Support appear here.</p>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {filtered.map((ref) => (
                            <div key={ref.id} className="bg-white/85 rounded-[22px] p-4 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-mono text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-100 text-[#7C3AED]">
                                            {ref.voucher_code}
                                        </span>
                                        {ref.is_anonymous_voucher && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[#5E546B] text-[9.5px] font-bold">
                                                <Shield className="w-3 h-3" />
                                                Anonymous
                                            </span>
                                        )}
                                        {ref.referral_reason_category === 'clinical_escalation_severe_symptoms' && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9.5px] font-bold">
                                                <AlertTriangle className="w-3 h-3" />
                                                Urgent
                                            </span>
                                        )}
                                    </div>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                                            ref.status === 'completed'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : ref.status === 'appointment_requested'
                                                ? 'bg-sky-100 text-sky-800'
                                                : 'bg-amber-100 text-amber-800'
                                        }`}
                                    >
                                        {ref.status?.replace(/_/g, ' ')}
                                    </span>
                                </div>

                                <div>
                                    <p className="text-xs font-bold text-[#2D2638] capitalize">
                                        {ref.referral_reason_category?.replace(/_/g, ' ')}
                                    </p>
                                    <p className="text-[11px] text-[#6E637C] mt-0.5">
                                        {ref.patient_name}
                                        {ref.patient_phone ? ` · ${ref.patient_phone}` : ''}
                                        {ref.hub_name ? ` · ${ref.hub_name}` : ''}
                                    </p>
                                    {ref.notes && (
                                        <p className="text-[11px] text-[#5E546B] bg-slate-50 p-2.5 rounded-2xl mt-2">
                                            {ref.notes}
                                        </p>
                                    )}
                                </div>

                                {ref.status !== 'completed' && (
                                    <div className="flex items-center gap-2 pt-1">
                                        {ref.status !== 'appointment_requested' && (
                                            <button
                                                type="button"
                                                onClick={() => handleUpdateStatus(ref.id, 'appointment_requested')}
                                                className="flex-1 py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                                            >
                                                Schedule Visit
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => handleUpdateStatus(ref.id, 'completed')}
                                            className="flex-1 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold"
                                        >
                                            Mark Completed
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
