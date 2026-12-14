import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import EStudioPanel from '@/Components/EStudioPanel';
import {
    PORTAL_PERMISSIONS,
    ADMIN_PERMISSION_PRESETS,
    getTrackLabel,
    getDocTypeLabel,
    getPermissionLabel,
} from '@/constants/specialistAccess';
import { getPartnerRoleLabel } from '@/constants/partnerRoles';
import {
    Stethoscope,
    Building2,
    BookOpen,
    Sparkles,
    CheckCircle2,
    MapPin,
    ExternalLink,
    Download,
    FileText,
    ShieldCheck,
    SlidersHorizontal,
    Trash2,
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
    const [editingSpecialistId, setEditingSpecialistId] = useState(null);
    const [draftPerms, setDraftPerms] = useState({});
    const [draftNotes, setDraftNotes] = useState({});
    const [deletingHub, setDeletingHub] = useState(null);
    const [deleteManagerToo, setDeleteManagerToo] = useState(false);
    const [deletingBusy, setDeletingBusy] = useState(false);

    const handleConfirmDeleteHub = () => {
        if (!deletingHub || deletingBusy) return;
        setDeletingBusy(true);
        router.delete(route('portal.admin.hubs.destroy', deletingHub.id), {
            data: { delete_manager: deleteManagerToo },
            preserveScroll: true,
            onFinish: () => {
                setDeletingBusy(false);
                setDeletingHub(null);
                setDeleteManagerToo(false);
            },
        });
    };

    const getPermsFor = (rev) => {
        if (draftPerms[rev.id] !== undefined) return draftPerms[rev.id];
        if (Array.isArray(rev.portal_permissions) && rev.portal_permissions.length > 0) {
            return rev.portal_permissions;
        }
        // Smart default based on their primary track
        const presetMap = {
            clinician_midwife: 'clinician',
            educator: 'educator',
            counselor: 'counselor',
            peer_coach: 'counselor',
            researcher: 'researcher',
            activist: 'activist',
        };
        const presetId = presetMap[rev.primary_track] || 'clinician';
        return ADMIN_PERMISSION_PRESETS.find((p) => p.id === presetId)?.permissions || [];
    };

    const toggleSpecialistPerm = (rev, permId) => {
        const cur = getPermsFor(rev);
        const next = cur.includes(permId) ? cur.filter((p) => p !== permId) : [...cur, permId];
        setDraftPerms((prev) => ({ ...prev, [rev.id]: next }));
    };

    const applyPreset = (revId, perms) => {
        setDraftPerms((prev) => ({ ...prev, [revId]: [...perms] }));
    };

    const handleSpecialistDecision = (rev, decision) => {
        router.post(
            route('portal.admin.specialists.review', rev.id),
            {
                decision,
                portal_permissions: decision === 'approved' ? getPermsFor(rev) : [],
                review_notes: draftNotes[rev.id] ?? rev.credential_review_notes ?? '',
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingSpecialistId(null),
            }
        );
    };

    const handleToggleHubEStudio = (hub, allow) => {
        router.post(
            route('portal.admin.hubs.permissions', hub.id),
            { allow_estudio: allow },
            { preserveScroll: true }
        );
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
                        { id: 'health', label: 'Specialists', icon: Stethoscope },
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

                {/* TAB 1: SPECIALISTS (CV, CREDENTIALS & GRANULAR ACCESS CONTROL) */}
                {activeTab === 'health' && (
                    <div className="space-y-3">
                        {healthPersonnel.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No specialists registered yet.
                            </div>
                        ) : (
                            healthPersonnel.map((rev) => {
                                const credStatus = rev.credential_verification_status || 'unsubmitted';
                                const isExpanded = editingSpecialistId === rev.id || credStatus === 'submitted';
                                const selectedPerms = getPermsFor(rev);
                                const docs = rev.documents || [];
                                const tracks = Array.isArray(rev.professional_tracks) && rev.professional_tracks.length > 0
                                    ? rev.professional_tracks
                                    : [rev.primary_track || 'clinician_midwife'];

                                return (
                                    <div key={rev.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-[#2D2638] leading-snug break-words">{rev.name}</p>
                                                <p className="text-[11px] text-[#7A6F8A] leading-snug break-words">
                                                    {rev.clinical_specialty || getTrackLabel(rev.primary_track || 'clinician_midwife')}
                                                    {rev.hpcz_registration_number ? ` · HPCZ: ${rev.hpcz_registration_number}` : ''}
                                                </p>
                                                <p className="text-[10.5px] text-[#8A7F99] leading-snug break-all">{rev.email || rev.phone}</p>
                                            </div>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                                credStatus === 'approved'
                                                    ? 'bg-emerald-50 text-emerald-700'
                                                    : credStatus === 'rejected' || credStatus === 'changes_requested'
                                                        ? 'bg-rose-50 text-rose-700'
                                                        : credStatus === 'submitted'
                                                            ? 'bg-purple-100 text-[#7C3AED]'
                                                            : 'bg-amber-50 text-amber-700'
                                            }`}>
                                                {credStatus.replace(/_/g, ' ')}
                                            </span>
                                        </div>

                                        {/* Tracks */}
                                        <div className="flex flex-wrap gap-1.5">
                                            {tracks.map((tr) => (
                                                <span key={tr} className="px-2 py-0.5 rounded-full bg-slate-100 text-[#4A4158] text-[10px] font-semibold">
                                                    {getTrackLabel(tr)}
                                                </span>
                                            ))}
                                        </div>

                                        {rev.bio && (
                                            <p className="text-[11px] text-[#5E546B] bg-slate-50/80 rounded-xl px-3 py-2">
                                                {rev.bio}
                                            </p>
                                        )}

                                        {/* Private CV & Supporting Documents */}
                                        <div className="space-y-1.5">
                                            <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A6F8A] flex items-center gap-1">
                                                <FileText className="w-3 h-3" />
                                                <span>Submitted CV &amp; Documents ({docs.length})</span>
                                            </p>
                                            {docs.length === 0 ? (
                                                <p className="text-[11px] text-[#8A7F99]">No CV or documents uploaded yet.</p>
                                            ) : (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {docs.map((doc) => (
                                                        <a
                                                            key={doc.id}
                                                            href={route('portal.credentials.download', doc.id)}
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-50 text-[#7C3AED] text-[11px] font-bold hover:bg-purple-100 transition"
                                                        >
                                                            <Download className="w-3 h-3 shrink-0" />
                                                            <span className="leading-snug break-words">
                                                                {getDocTypeLabel(doc.document_type).split(' (')[0]}: {doc.title}
                                                            </span>
                                                        </a>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Currently Granted Permissions Summary (when collapsed) */}
                                        {!isExpanded && (
                                            <div className="flex items-center justify-between gap-2 pt-1">
                                                <div className="flex flex-wrap gap-1 min-w-0">
                                                    {(rev.portal_permissions || []).length === 0 ? (
                                                        <span className="text-[10.5px] text-[#8A7F99]">No tool permissions granted</span>
                                                    ) : (
                                                        (rev.portal_permissions || []).map((p) => (
                                                            <span key={p} className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                                {getPermissionLabel(p)}
                                                            </span>
                                                        ))
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setEditingSpecialistId(rev.id)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 text-[#7C3AED] text-[11px] font-bold shrink-0"
                                                >
                                                    <SlidersHorizontal className="w-3 h-3" />
                                                    <span>Manage Access</span>
                                                </button>
                                            </div>
                                        )}

                                        {/* Expandable Access Control & Review Panel */}
                                        {isExpanded && (
                                            <div className="pt-2.5 border-t border-slate-100 space-y-3">
                                                {/* 1-Click Presets */}
                                                <div className="space-y-1.5">
                                                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7C3AED]">
                                                        1-Click Role Presets
                                                    </p>
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {ADMIN_PERMISSION_PRESETS.map((preset) => (
                                                            <button
                                                                key={preset.id}
                                                                type="button"
                                                                onClick={() => applyPreset(rev.id, preset.permissions)}
                                                                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-purple-50 hover:text-[#7C3AED] text-[10.5px] font-bold text-[#4A4158] transition"
                                                            >
                                                                {preset.label}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                {/* Granular Permission Checkboxes */}
                                                <div className="space-y-1.5">
                                                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#7A6F8A]">
                                                        Granted Management Tools ({selectedPerms.length})
                                                    </p>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                        {PORTAL_PERMISSIONS.map((perm) => {
                                                            const checked = selectedPerms.includes(perm.id);
                                                            return (
                                                                <button
                                                                    key={perm.id}
                                                                    type="button"
                                                                    onClick={() => toggleSpecialistPerm(rev, perm.id)}
                                                                    className={`text-left p-2.5 rounded-xl border transition ${
                                                                        checked
                                                                            ? 'bg-purple-50/90 border-[#7C3AED]'
                                                                            : 'bg-white border-slate-200'
                                                                    }`}
                                                                >
                                                                    <p className={`text-[11px] font-bold ${checked ? 'text-[#7C3AED]' : 'text-[#2D2638]'}`}>
                                                                        {checked ? '✓ ' : ''}{perm.label}
                                                                    </p>
                                                                    <p className="text-[10px] text-[#7A6F8A] mt-0.5 leading-snug">
                                                                        {perm.shortDesc}
                                                                    </p>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                <input
                                                    type="text"
                                                    value={draftNotes[rev.id] ?? rev.credential_review_notes ?? ''}
                                                    onChange={(e) => setDraftNotes((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                                                    placeholder="Admin feedback note (optional, or explain missing docs)..."
                                                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                                />

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSpecialistDecision(rev, 'approved')}
                                                        className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1"
                                                    >
                                                        <ShieldCheck className="w-3.5 h-3.5" />
                                                        <span>{credStatus === 'approved' ? 'Save Permissions' : 'Approve & Grant Access'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSpecialistDecision(rev, 'changes_requested')}
                                                        className="px-3 py-2.5 rounded-xl bg-amber-50 text-amber-800 text-[11px] font-bold"
                                                    >
                                                        Request Docs
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSpecialistDecision(rev, 'rejected')}
                                                        className="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold"
                                                    >
                                                        Decline
                                                    </button>
                                                    {credStatus !== 'submitted' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setEditingSpecialistId(null)}
                                                            className="px-2.5 py-2.5 rounded-xl text-[11px] font-bold text-[#7A6F8A]"
                                                        >
                                                            Close
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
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
                                            <p className="text-sm font-bold text-[#2D2638] leading-snug break-words">{hub.organization_name}</p>
                                            <p className="text-[11px] text-[#7A6F8A] capitalize">
                                                {hub.hub_type?.replace('_', ' ')} · {hub.district}, {hub.province}
                                            </p>
                                            <p className="text-[10.5px] text-[#8A7F99] leading-snug break-all">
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
                                    {(hub.primary_role || (Array.isArray(hub.core_services) && hub.core_services.length > 0)) && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {hub.primary_role && (
                                                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#7C3AED] text-[10px] font-bold">
                                                    {getPartnerRoleLabel(hub.primary_role) || hub.primary_role}
                                                </span>
                                            )}
                                            {(hub.core_services || []).slice(0, 3).map((srv) => (
                                                <span key={srv} className="px-2 py-0.5 rounded-full bg-slate-100 text-[#4A4158] text-[10px] font-semibold">
                                                    {srv}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    <div className="flex flex-wrap items-center gap-2">
                                        {hub.verification_status !== 'verified' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHubStatus(hub.id, 'verified')}
                                                className="flex-1 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                            >
                                                Approve Organization
                                            </button>
                                        )}
                                        {hub.verification_status === 'verified' && hub.manager && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleToggleHubEStudio(
                                                        hub,
                                                        !(hub.manager.portal_permissions || []).includes('create_courses')
                                                    )
                                                }
                                                className={`flex-1 py-2 px-3 rounded-xl text-[11px] font-bold ${
                                                    (hub.manager.portal_permissions || []).includes('create_courses')
                                                        ? 'bg-purple-100 text-[#7C3AED]'
                                                        : 'bg-slate-100 text-[#4A4158]'
                                                }`}
                                            >
                                                {(hub.manager.portal_permissions || []).includes('create_courses')
                                                    ? '✓ E-Studio Enabled (Revoke)'
                                                    : 'Grant E-Studio Access'}
                                            </button>
                                        )}
                                        {hub.verification_status !== 'suspended' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHubStatus(hub.id, 'suspended')}
                                                className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 text-[11px] font-bold"
                                            >
                                                Suspend
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDeleteManagerToo(false);
                                                setDeletingHub(hub);
                                            }}
                                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition"
                                            aria-label={`Delete ${hub.organization_name}`}
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>Delete</span>
                                        </button>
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
                                            <p className="text-[11px] text-[#6E637C] leading-snug mt-0.5">{art.summary}</p>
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
                                            <p className="text-xs font-bold text-[#2D2638] leading-snug">{art.title}</p>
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
            <AppModal
                open={Boolean(deletingHub)}
                onClose={() => {
                    if (!deletingBusy) {
                        setDeletingHub(null);
                        setDeleteManagerToo(false);
                    }
                }}
                title="Delete Organization Permanently"
            >
                <div className="space-y-3">
                    <p className="text-xs text-[#4A4158] leading-relaxed">
                        This will permanently delete <strong className="text-[#2D2638]">{deletingHub?.organization_name}</strong> along with all of its MOUs, uploaded files, product catalog, referrals, and communication logs. This action cannot be undone.
                    </p>

                    {deletingHub?.manager && (
                        <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-rose-50/70 border border-rose-200/70 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={deleteManagerToo}
                                onChange={(e) => setDeleteManagerToo(e.target.checked)}
                                className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                            />
                            <span className="text-[11px] text-rose-900 leading-snug">
                                Also permanently delete the manager user account (<strong>{deletingHub.manager.name}</strong>{deletingHub.manager.email ? ` · ${deletingHub.manager.email}` : ''}) and all of their data.
                            </span>
                        </label>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            disabled={deletingBusy}
                            onClick={() => {
                                setDeletingHub(null);
                                setDeleteManagerToo(false);
                            }}
                            className="flex-1 py-2.5 rounded-full bg-slate-100 text-[#4A4158] text-xs font-bold"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deletingBusy}
                            onClick={handleConfirmDeleteHub}
                            className="flex-1 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                        >
                            {deletingBusy ? 'Deleting...' : 'Delete Permanently'}
                        </button>
                    </div>
                </div>
            </AppModal>
        </MobileAppLayout>
    );
}
