import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    BookOpen,
    Users,
    CheckCircle2,
    ShieldCheck,
} from 'lucide-react';

export default function ReviewerQueue({
    pendingArticles = [],
    approvedArticles = [],
    educatorApplications = [],
}) {
    const { auth, flash } = usePage().props;
    const canApprove = Boolean(auth?.tierPolicy?.can_approve_learning_content) || auth?.user?.role === 'admin' || auth?.user?.hpcz_verification_status === 'verified';
    const [activeTab, setActiveTab] = useState('pending');

    const handleApprove = (id) => router.post(route('portal.reviewer.approve', id), {}, { preserveScroll: true });
    const handleReject = (id) => router.post(route('portal.reviewer.reject', id), {}, { preserveScroll: true });
    const handleEducator = (id, status) => router.post(route('portal.educators.review', id), { status }, { preserveScroll: true });

    return (
        <MobileAppLayout title="Medical Review" subtitle="Approve Courses & Educators">
            <Head title="Medical Review Queue - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 3-Tab Switcher */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/80 rounded-2xl">
                    {[
                        { id: 'pending', label: `Pending (${pendingArticles.length})`, icon: ShieldCheck },
                        { id: 'educators', label: `Educators`, icon: Users },
                        { id: 'approved', label: `Approved`, icon: BookOpen },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                                    active ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="leading-tight">{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: PENDING COURSES */}
                {activeTab === 'pending' && (
                    <div className="space-y-3">
                        {pendingArticles.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#7A6F8A]">
                                No pending courses awaiting medical review.
                            </div>
                        ) : (
                            pendingArticles.map((art) => (
                                <div key={art.id} className="bg-white/85 rounded-[22px] p-4 space-y-2.5">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-[#7C3AED]">
                                            {art.category?.name} · {art.format?.replace(/_/g, ' ')}
                                        </span>
                                        <p className="text-sm font-bold text-[#2D2638] mt-0.5">{art.title}</p>
                                        <p className="text-xs text-[#6E637C] mt-1 leading-relaxed">{art.summary}</p>
                                        <p className="text-[10.5px] text-[#8A7F99] mt-1">
                                            Submitted by {art.author?.name || 'Educator'} · {art.read_time_minutes || 5} min
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <button
                                            type="button"
                                            disabled={!canApprove}
                                            onClick={() => handleApprove(art.id)}
                                            className="flex-1 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                                        >
                                            Approve &amp; Publish
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!canApprove}
                                            onClick={() => handleReject(art.id)}
                                            className="px-4 py-2.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold disabled:opacity-50"
                                        >
                                            Request Edits
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 2: EDUCATOR APPLICATIONS */}
                {activeTab === 'educators' && (
                    <div className="space-y-2.5">
                        {educatorApplications.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#7A6F8A]">
                                No educator applications yet.
                            </div>
                        ) : (
                            educatorApplications.map((ed) => (
                                <div key={ed.id} className="bg-white/85 rounded-[22px] p-4 space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#2D2638] leading-snug break-words">{ed.name}</p>
                                            <p className="text-[11px] text-[#7A6F8A] leading-snug break-all">{ed.email}</p>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            ed.educator_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                        }`}>
                                            {ed.educator_status}
                                        </span>
                                    </div>
                                    {ed.educator_bio && <p className="text-xs text-[#5E546B]">{ed.educator_bio}</p>}
                                    {ed.educator_status === 'pending' && (
                                        <div className="flex gap-2 pt-1">
                                            <button
                                                type="button"
                                                disabled={!canApprove}
                                                onClick={() => handleEducator(ed.id, 'approved')}
                                                className="flex-1 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold disabled:opacity-50"
                                            >
                                                Approve Educator
                                            </button>
                                            <button
                                                type="button"
                                                disabled={!canApprove}
                                                onClick={() => handleEducator(ed.id, 'rejected')}
                                                className="px-4 py-2 rounded-full bg-rose-50 text-rose-700 text-xs font-bold disabled:opacity-50"
                                            >
                                                Decline
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 3: APPROVED COURSES */}
                {activeTab === 'approved' && (
                    <div className="space-y-2.5">
                        {approvedArticles.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#7A6F8A]">
                                No approved courses published yet.
                            </div>
                        ) : (
                            approvedArticles.map((art) => (
                                <Link
                                    key={art.id}
                                    href={`/learn/article/${art.slug}`}
                                    className="block bg-white/85 rounded-[22px] p-4 space-y-1"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-xs font-bold text-[#2D2638] leading-snug">{art.title}</p>
                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
                                            Live
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-[#7A6F8A]">
                                        {art.category?.name} · {art.read_time_minutes || 5} min
                                    </p>
                                </Link>
                            ))
                        )}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
