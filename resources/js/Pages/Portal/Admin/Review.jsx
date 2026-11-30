import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import EStudioPanel from '@/Components/EStudioPanel';
import {
    Stethoscope,
    Building2,
    BookOpen,
    Sparkles,
    CheckCircle2,
    MapPin,
    ExternalLink,
} from 'lucide-react';

export default function AdminReview({
    healthPersonnel = [],
    hubs = [],
    educatorApplications = [],
    pendingArticles = [],
    approvedArticles = [],
    categories = [],
    mythsCount = 0,
    estudioSummary = null,
}) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState(estudioSummary ? 'estudio' : 'health');

    const handleHpczVerify = (userId, status) => {
        router.post(route('portal.admin.users.verify-hpcz', userId), { status }, { preserveScroll: true });
    };

    const handleHubStatus = (hubId, verification_status) => {
        router.patch(route('portal.admin.hubs.status', hubId), { verification_status }, { preserveScroll: true });
    };

    const handleEducatorReview = (userId, status) => {
        router.post(route('portal.educators.review', userId), { status }, { preserveScroll: true });
    };

    const handleApproveContent = (resourceId) => {
        router.post(route('portal.reviewer.approve', resourceId), {}, { preserveScroll: true });
    };

    const handleRejectContent = (resourceId) => {
        router.post(route('portal.reviewer.reject', resourceId), {}, { preserveScroll: true });
    };

    return (
        <MobileAppLayout title="Check & Review" subtitle="Approve Health, Hubs, Learn & E-Studio">
            <Head title="Admin Review & E-Studio - Mwezi" />

            <div className="space-y-4">
                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 4-Tab Switcher (Health | Hubs | Learn | E-Studio) */}
                <div className="grid grid-cols-4 gap-1 p-1 bg-white/80 backdrop-blur-xl rounded-2xl border border-white shadow-2xs">
                    {[
                        { id: 'health', label: 'Health', icon: Stethoscope },
                        { id: 'hubs', label: 'Hubs', icon: Building2 },
                        { id: 'content', label: 'Learn', icon: BookOpen },
                        { id: 'estudio', label: 'E-Studio', icon: Sparkles },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2 px-1.5 rounded-xl text-[11px] font-bold flex flex-col items-center justify-center space-y-0.5 transition ${
                                    active ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: HEALTH PERSONNEL */}
                {activeTab === 'health' && (
                    <div className="space-y-2.5">
                        {healthPersonnel.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No health personnel registered yet.
                            </div>
                        ) : (
                            healthPersonnel.map((rev) => (
                                <div key={rev.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-[#2D2638] truncate">{rev.name}</p>
                                            <p className="text-[11px] text-[#7A6F8A] truncate">
                                                {rev.clinical_specialty || 'Clinician'} · HPCZ: {rev.hpcz_registration_number || 'N/A'}
                                            </p>
                                            <p className="text-[10.5px] text-[#8A7F99] truncate">{rev.email || rev.phone}</p>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                            rev.hpcz_verification_status === 'verified'
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : rev.hpcz_verification_status === 'rejected'
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : 'bg-amber-50 text-amber-700'
                                        }`}>
                                            {rev.hpcz_verification_status || 'pending'}
                                        </span>
                                    </div>
                                    <div className="flex items-center space-x-2">
                                        {rev.hpcz_verification_status !== 'verified' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHpczVerify(rev.id, 'verified')}
                                                className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                            >
                                                Approve Health Personnel
                                            </button>
                                        )}
                                        {rev.hpcz_verification_status !== 'rejected' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHpczVerify(rev.id, 'rejected')}
                                                className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold"
                                            >
                                                Reject
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 2: NGO / SCHOOLS / HUBS */}
                {activeTab === 'hubs' && (
                    <div className="space-y-2.5">
                        {hubs.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No support organizations awaiting review.
                            </div>
                        ) : (
                            hubs.map((hub) => (
                                <div key={hub.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-[#2D2638] truncate">{hub.organization_name}</p>
                                            <p className="text-[11px] text-[#7A6F8A] capitalize">
                                                {hub.hub_type?.replace('_', ' ')} · {hub.district}, {hub.province}
                                            </p>
                                            <p className="text-[10.5px] text-[#8A7F99] truncate">
                                                {hub.contact_phone} {hub.coordinator_email ? `· ${hub.coordinator_email}` : ''}
                                            </p>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                            hub.verification_status === 'verified'
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : hub.verification_status === 'suspended'
                                                    ? 'bg-rose-50 text-rose-700'
                                                    : 'bg-amber-50 text-amber-700'
                                        }`}>
                                            {hub.verification_status}
                                        </span>
                                    </div>
                                    {hub.google_maps_url && (
                                        <a
                                            href={hub.google_maps_url.startsWith('http') ? hub.google_maps_url : `https://maps.google.com/?q=${encodeURIComponent(hub.google_maps_url)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center space-x-1 text-[11px] font-semibold text-[#7C3AED]"
                                        >
                                            <MapPin className="w-3.5 h-3.5" />
                                            <span>Inspect Google Maps Pin</span>
                                            <ExternalLink className="w-3 h-3" />
                                        </a>
                                    )}
                                    <div className="flex items-center space-x-2">
                                        {hub.verification_status !== 'verified' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHubStatus(hub.id, 'verified')}
                                                className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                            >
                                                Approve Organization
                                            </button>
                                        )}
                                        {hub.verification_status !== 'suspended' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHubStatus(hub.id, 'suspended')}
                                                className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold"
                                            >
                                                Suspend
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 3: LEARNING CONTENT & EDUCATORS */}
                {activeTab === 'content' && (
                    <div className="space-y-4">
                        {educatorApplications.length > 0 && (
                            <div className="space-y-2">
                                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] px-1">
                                    Educator Applications
                                </h3>
                                {educatorApplications.map((ed) => (
                                    <div key={ed.id} className="bg-white/85 rounded-[22px] p-4 border border-white shadow-2xs space-y-2">
                                        <div className="flex items-start justify-between">
                                            <div>
                                                <p className="text-xs font-bold text-[#2D2638]">{ed.name}</p>
                                                <p className="text-[10.5px] text-[#7A6F8A]">{ed.email}</p>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                ed.educator_status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                            }`}>
                                                {ed.educator_status}
                                            </span>
                                        </div>
                                        {ed.educator_bio && <p className="text-[11px] text-[#5E546B]">{ed.educator_bio}</p>}
                                        {ed.educator_status === 'pending' && (
                                            <div className="flex space-x-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleEducatorReview(ed.id, 'approved')}
                                                    className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                                >
                                                    Approve Educator
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleEducatorReview(ed.id, 'rejected')}
                                                    className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold"
                                                >
                                                    Decline
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] px-1">
                                Pending Learning Content ({pendingArticles.length})
                            </h3>
                            {pendingArticles.length === 0 ? (
                                <div className="bg-white/85 rounded-3xl p-5 text-center text-xs text-[#8A7F99] border border-white">
                                    No pending courses awaiting review.
                                </div>
                            ) : (
                                pendingArticles.map((art) => (
                                    <div key={art.id} className="bg-white/85 rounded-[22px] p-4 border border-white shadow-2xs space-y-2">
                                        <div>
                                            <span className="text-[10px] font-bold uppercase text-[#7C3AED]">{art.category?.name} · {art.format}</span>
                                            <p className="text-sm font-bold text-[#2D2638]">{art.title}</p>
                                            <p className="text-[11px] text-[#6E637C] line-clamp-2 mt-0.5">{art.summary}</p>
                                            <p className="text-[10px] text-[#8A7F99] mt-1">By {art.author?.name || 'Educator'}</p>
                                        </div>
                                        <div className="flex space-x-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => handleApproveContent(art.id)}
                                                className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                            >
                                                Approve &amp; Publish
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleRejectContent(art.id)}
                                                className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold"
                                            >
                                                Request Edits
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {approvedArticles.length > 0 && (
                            <div className="space-y-2">
                                <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 px-1">
                                    Published Courses &amp; Modules ({approvedArticles.length})
                                </h3>
                                {approvedArticles.slice(0, 10).map((art) => (
                                    <Link
                                        key={art.id}
                                        href={`/learn/article/${art.slug}`}
                                        className="block bg-white/80 rounded-2xl p-3 border border-white hover:bg-white transition"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-[#2D2638] truncate">{art.title}</p>
                                            {art.course_title && (
                                                <span className="shrink-0 text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-[#7C3AED]">
                                                    Mod {art.module_order || 1}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[10.5px] text-[#8A7F99]">
                                            {art.course_title ? `${art.course_title} · ` : ''}{art.category?.name} · {art.read_time_minutes} min
                                        </p>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 4: HARMONIZED E-STUDIO */}
                {activeTab === 'estudio' && (
                    <div className="pb-6">
                        <EStudioPanel
                            categories={categories}
                            lessonsCount={approvedArticles.length}
                            mythsCount={mythsCount}
                            estudioSummary={estudioSummary}
                            createRoute="portal.admin.estudio.create"
                            smartUploadRoute="portal.admin.estudio.smart-upload"
                            templateRoute="portal.admin.estudio.template"
                            canFeature={true}
                            submitVerb="Publish"
                        />
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
