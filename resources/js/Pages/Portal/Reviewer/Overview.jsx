import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Stethoscope,
    ShieldCheck,
    BookOpen,
    Sparkles,
    HeartPulse,
    Clock,
    AlertTriangle,
    ChevronRight,
} from 'lucide-react';

export default function ReviewerOverview({ kpis = {}, pendingArticles = [], urgentReferrals = [] }) {
    const { auth } = usePage().props;
    const user = auth?.user;
    const isVerified = user?.role === 'admin' || user?.hpcz_verification_status === 'verified';

    const quickActions = [
        { label: 'Review', href: '/portal/reviewer/queue', icon: ShieldCheck, tint: 'bg-purple-50 text-[#7C3AED]' },
        { label: 'Vouchers', href: '/portal/reviewer/care', icon: HeartPulse, tint: 'bg-rose-50 text-rose-600' },
        { label: 'E-Studio', href: '/portal/reviewer/estudio', icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600' },
        { label: 'Learn Hub', href: '/learn', icon: BookOpen, tint: 'bg-amber-50 text-amber-600' },
    ];

    return (
        <MobileAppLayout
            title="Clinical Overview"
            subtitle={user?.clinical_specialty || 'Clinician / Midwife Portal'}
        >
            <Head title="Clinician Overview - Mwezi" />

            <div className="space-y-4 pb-6">
                {/* HPCZ VERIFICATION STATUS BANNER */}
                <div className="bg-white/85 rounded-[24px] p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                                <Stethoscope className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#2D2638] truncate">{user?.name}</p>
                                <p className="text-[11px] text-[#7A6F8A] truncate">
                                    HPCZ: {user?.hpcz_registration_number || 'Pending registration'}
                                </p>
                            </div>
                        </div>
                        <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                isVerified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}
                        >
                            {isVerified ? 'HPCZ Verified' : 'Pending HPCZ'}
                        </span>
                    </div>

                    {!isVerified && (
                        <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-amber-50 text-amber-800 text-[11px]">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>Your HPCZ license is awaiting Admin verification. You can preview drafts and prepare content in E-Studio.</span>
                        </div>
                    )}
                </div>

                {/* 4 KPI CARDS */}
                <div className="grid grid-cols-2 gap-2.5">
                    <Link href="/portal/reviewer/queue" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Pending Courses</span>
                        <span className="text-2xl font-black text-[#7C3AED] block">{kpis.pending_courses || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">{kpis.pending_educators || 0} educators pending</span>
                    </Link>

                    <Link href="/portal/reviewer/care" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Open Referrals</span>
                        <span className="text-2xl font-black text-rose-600 block">{kpis.open_referrals || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">Clinical vouchers</span>
                    </Link>

                    <Link href="/portal/reviewer/estudio" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Verified Myths</span>
                        <span className="text-2xl font-black text-emerald-600 block">{kpis.verified_myths || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">Fact-checked entries</span>
                    </Link>

                    <Link href="/portal/reviewer/queue" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                        <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Approved Courses</span>
                        <span className="text-2xl font-black text-[#2D2638] block">{kpis.approved_courses || 0}</span>
                        <span className="text-[10px] text-[#8A7F99] block">Live on Learn Hub</span>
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

                {/* PRIORITY CLINICAL REFERRALS */}
                {urgentReferrals.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600">
                                Priority Clinical Referrals
                            </h3>
                            <Link href="/portal/reviewer/care" className="text-[11px] font-bold text-[#7C3AED] inline-flex items-center">
                                <span>Care Queue</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                        {urgentReferrals.map((ref) => (
                            <Link
                                key={ref.id}
                                href="/portal/reviewer/care"
                                className="block bg-white/85 rounded-[22px] p-4 space-y-1.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700">
                                        {ref.voucher_code}
                                    </span>
                                    {ref.referral_reason_category === 'clinical_escalation_severe_symptoms' && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                                            <AlertTriangle className="w-3 h-3" />
                                            Escalation
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs font-bold text-[#2D2638] capitalize">
                                    {ref.referral_reason_category?.replace(/_/g, ' ')}
                                </p>
                                <p className="text-[11px] text-[#7A6F8A]">
                                    {ref.patient_name}{ref.hub_name ? ` · ${ref.hub_name}` : ''}
                                </p>
                            </Link>
                        ))}
                    </div>
                )}

                {/* PENDING MEDICAL REVIEW DRAFTS */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                        <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#7C3AED]">
                            Pending Medical Fact-Checks
                        </h3>
                        <Link href="/portal/reviewer/queue" className="text-[11px] font-bold text-[#7C3AED] inline-flex items-center">
                            <span>All Drafts</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                    {pendingArticles.length === 0 ? (
                        <div className="bg-white/85 rounded-[22px] p-5 text-center text-xs text-[#7A6F8A]">
                            All learning drafts have been reviewed.
                        </div>
                    ) : (
                        pendingArticles.map((art) => (
                            <Link
                                key={art.id}
                                href="/portal/reviewer/queue"
                                className="block bg-white/85 rounded-[22px] p-4 space-y-1"
                            >
                                <span className="text-[10px] font-bold uppercase text-[#7C3AED]">
                                    {art.category?.name} · {art.format}
                                </span>
                                <p className="text-xs font-bold text-[#2D2638] truncate">{art.title}</p>
                                <p className="text-[11px] text-[#7A6F8A] truncate">By {art.author?.name || 'Educator'}</p>
                            </Link>
                        ))
                    )}
                </div>
            </div>
        </MobileAppLayout>
    );
}
