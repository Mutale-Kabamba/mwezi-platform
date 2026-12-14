import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    SPECIALIST_TRACKS,
    CREDENTIAL_DOC_TYPES,
    PORTAL_PERMISSIONS,
    getTrackLabel,
    getDocTypeLabel,
} from '@/constants/specialistAccess';
import { getRecommendedDocTypeForTrack } from '@/utils/formHelpers';
import {
    Stethoscope,
    ShieldCheck,
    BookOpen,
    Sparkles,
    HeartPulse,
    Clock,
    AlertTriangle,
    ChevronRight,
    UploadCloud,
    FileText,
    Trash2,
    Download,
    CheckCircle2,
    Lock,
    Send,
} from 'lucide-react';

export default function ReviewerOverview({
    kpis = {},
    pendingArticles = [],
    urgentReferrals = [],
    documents = [],
    grantedPermissions = [],
}) {
    const { auth, flash, errors } = usePage().props;
    const user = auth?.user;
    const status = user?.credential_verification_status || 'unsubmitted';
    const isApproved = user?.role === 'admin' || status === 'approved' || grantedPermissions.length > 0;
    const [showDossier, setShowDossier] = useState(!isApproved);
    const [showAccessModal, setShowAccessModal] = useState(false);

    const canReview = grantedPermissions.includes('review_approve_content');
    const canCare = grantedPermissions.includes('manage_clinical_care');
    const canStudio =
        grantedPermissions.includes('create_courses') ||
        grantedPermissions.includes('manage_luna_knowledge');

    const hasCv = documents.some((d) => d.document_type === 'cv');

    const docForm = useForm({
        document_type: getRecommendedDocTypeForTrack(user?.primary_track || 'clinician_midwife', hasCv),
        title: '',
        file: null,
    });

    const submitForm = useForm({
        primary_track: user?.primary_track || 'clinician_midwife',
        professional_tracks: Array.isArray(user?.professional_tracks) && user.professional_tracks.length > 0
            ? user.professional_tracks
            : [user?.primary_track || 'clinician_midwife'],
        clinical_specialty: user?.clinical_specialty || '',
        hpcz_registration_number: user?.hpcz_registration_number || '',
        bio: user?.bio || '',
    });

    const activeTrackMeta = SPECIALIST_TRACKS.find((t) => t.id === submitForm.data.primary_track);

    const handleUploadDoc = (e) => {
        e.preventDefault();
        if (!docForm.data.file) return;
        docForm.post(route('portal.reviewer.credentials.documents.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                docForm.reset('title', 'file');
                docForm.setData('document_type', getRecommendedDocTypeForTrack(submitForm.data.primary_track, true));
            },
        });
    };

    const handleSubmitCredentials = (e) => {
        e.preventDefault();
        submitForm.post(route('portal.reviewer.credentials.submit'), {
            preserveScroll: true,
        });
    };

    const toggleTrack = (trackId) => {
        if (trackId === submitForm.data.primary_track) return;
        const cur = submitForm.data.professional_tracks || [];
        submitForm.setData(
            'professional_tracks',
            cur.includes(trackId) ? cur.filter((x) => x !== trackId) : [...cur, trackId]
        );
    };

    const quickActions = [
        ...(canReview ? [{ label: 'Review', href: '/portal/reviewer/queue', icon: ShieldCheck, tint: 'bg-purple-50 text-[#7C3AED]' }] : []),
        ...(canCare ? [{ label: 'Care', href: '/portal/reviewer/care', icon: HeartPulse, tint: 'bg-rose-50 text-rose-600' }] : []),
        ...(canStudio ? [{ label: 'E-Studio', href: '/portal/reviewer/estudio', icon: Sparkles, tint: 'bg-emerald-50 text-emerald-600' }] : []),
        { label: 'Learn Hub', href: '/learn', icon: BookOpen, tint: 'bg-amber-50 text-amber-600' },
    ];

    const statusBadge = {
        approved: { text: 'Verified', cls: 'bg-emerald-50 text-emerald-700' },
        submitted: { text: 'Under Review', cls: 'bg-amber-50 text-amber-700' },
        changes_requested: { text: 'Action Needed', cls: 'bg-rose-50 text-rose-700' },
        rejected: { text: 'Declined', cls: 'bg-rose-50 text-rose-700' },
        unsubmitted: { text: 'Submit CV', cls: 'bg-purple-50 text-[#7C3AED]' },
    }[isApproved ? 'approved' : status] || { text: 'Pending', cls: 'bg-amber-50 text-amber-700' };

    return (
        <MobileAppLayout
            title="Specialist Portal"
            subtitle={user?.clinical_specialty || getTrackLabel(user?.primary_track || 'clinician_midwife')}
        >
            <Head title="Specialist Portal - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {errors?.cv && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{errors.cv}</span>
                    </div>
                )}

                {/* SPECIALIST IDENTITY & VERIFICATION STATUS CARD */}
                <div className="bg-white/85 rounded-[24px] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                                <Stethoscope className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm font-extrabold text-[#2D2638] leading-snug break-words">{user?.name}</p>
                                <p className="text-[11px] text-[#7A6F8A] leading-snug break-words">
                                    {getTrackLabel(user?.primary_track || 'clinician_midwife')}
                                    {user?.clinical_specialty ? ` · ${user.clinical_specialty}` : ''}
                                </p>
                            </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase shrink-0 ${statusBadge.cls}`}>
                            {statusBadge.text}
                        </span>
                    </div>

                    {/* Status Guidance */}
                    {!isApproved && status === 'submitted' && (
                        <div className="flex items-center gap-2 p-2.5 rounded-2xl bg-amber-50 text-amber-800 text-[11px]">
                            <Clock className="w-4 h-4 shrink-0" />
                            <span>Your CV &amp; documents are with Admin. Once approved, your granted management tools will unlock automatically.</span>
                        </div>
                    )}

                    {!isApproved && (status === 'changes_requested' || status === 'rejected') && user?.credential_review_notes && (
                        <div className="p-3 rounded-2xl bg-rose-50 text-rose-800 text-[11px] space-y-1">
                            <p className="font-bold">Admin Review Note:</p>
                            <p>{user.credential_review_notes}</p>
                        </div>
                    )}

                    {isApproved && (
                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100/80">
                            <button
                                type="button"
                                onClick={() => setShowAccessModal(true)}
                                className="text-[11px] font-bold text-[#7C3AED] inline-flex items-center gap-1.5"
                            >
                                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                <span>Access · {grantedPermissions.length} tools</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowDossier((v) => !v)}
                                className="text-[11px] font-semibold text-[#6E637C] inline-flex items-center gap-1"
                            >
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                                <span>{showDossier ? 'Hide CV' : `CV & Docs (${documents.length})`}</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* CREDENTIAL DOSSIER (CV + SUPPORTING DOCUMENTS) */}
                {showDossier && (
                    <div className="bg-white/85 rounded-[24px] p-4 sm:p-5 space-y-4">
                        <div>
                            <h3 className="text-sm font-extrabold text-[#2D2638]">
                                {isApproved ? 'Credentials & Documents' : 'Submit CV & Relevant Documents'}
                            </h3>
                            <p className="text-[11px] text-[#7A6F8A] mt-0.5">
                                Stored privately — only visible to you and Mwezi Admins for role verification.
                            </p>
                            {activeTrackMeta?.suggestedDocs && (
                                <p className="text-[11px] font-semibold text-[#7C3AED] bg-purple-50/80 rounded-xl px-3 py-1.5 mt-2">
                                    Recommended for {activeTrackMeta.label}: {activeTrackMeta.suggestedDocs}
                                </p>
                            )}
                        </div>

                        {/* Upload Document Form */}
                        <form onSubmit={handleUploadDoc} className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-100">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <select
                                    value={docForm.data.document_type}
                                    onChange={(e) => docForm.setData('document_type', e.target.value)}
                                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
                                >
                                    {CREDENTIAL_DOC_TYPES.map((d) => (
                                        <option key={d.value} value={d.value}>
                                            {d.label}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="text"
                                    value={docForm.data.title}
                                    onChange={(e) => docForm.setData('title', e.target.value)}
                                    placeholder="Label (optional, e.g. Midwifery CV)"
                                    className="w-full min-w-0 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                />
                            </div>
                            <input
                                type="file"
                                required
                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                onChange={(e) => docForm.setData('file', e.target.files?.[0] || null)}
                                className="w-full text-[11px] text-[#5E546B] file:mr-2.5 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-[11px] file:font-bold file:bg-purple-50 file:text-[#7C3AED]"
                            />
                            {docForm.errors.file && (
                                <p className="text-[11px] text-rose-600 font-medium">{docForm.errors.file}</p>
                            )}
                            <button
                                type="submit"
                                disabled={docForm.processing || !docForm.data.file}
                                className="w-full py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                            >
                                <UploadCloud className="w-4 h-4" />
                                <span>{docForm.processing ? 'Uploading...' : 'Upload Private Document'}</span>
                            </button>
                        </form>

                        {/* Uploaded Documents List */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A6F8A]">
                                    Uploaded Files ({documents.length})
                                </span>
                                <span className={`text-[10.5px] font-bold ${hasCv ? 'text-emerald-600' : 'text-amber-600'}`}>
                                    {hasCv ? 'CV Attached' : 'CV Required'}
                                </span>
                            </div>

                            {documents.length === 0 ? (
                                <p className="text-xs text-[#8A7F99] py-2">
                                    No documents uploaded yet. Start by uploading your CV / Resume.
                                </p>
                            ) : (
                                documents.map((doc) => (
                                    <div
                                        key={doc.id}
                                        className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-slate-100"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <span className="text-[10px] font-bold uppercase text-[#7C3AED] block">
                                                {getDocTypeLabel(doc.document_type)}
                                            </span>
                                            <p className="text-xs font-bold text-[#2D2638] leading-snug break-words">{doc.title}</p>
                                            <p className="text-[10.5px] text-[#8A7F99] leading-snug break-all">{doc.file_name}</p>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <a
                                                href={route('portal.credentials.download', doc.id)}
                                                className="p-2 rounded-xl bg-purple-50 text-[#7C3AED]"
                                                title="Download"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    router.delete(route('portal.reviewer.credentials.documents.destroy', doc.id), {
                                                        preserveScroll: true,
                                                    })
                                                }
                                                className="p-2 rounded-xl bg-rose-50 text-rose-600"
                                                title="Delete"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Specialist Tracks & Submit For Review */}
                        {!isApproved && (
                            <form onSubmit={handleSubmitCredentials} className="space-y-3 pt-2 border-t border-slate-100">
                                <div>
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1">Primary Track</label>
                                    <select
                                        value={submitForm.data.primary_track}
                                        onChange={(e) => {
                                            const next = e.target.value;
                                            const cur = submitForm.data.professional_tracks || [];
                                            submitForm.setData({
                                                ...submitForm.data,
                                                primary_track: next,
                                                professional_tracks: cur.includes(next) ? cur : [...cur, next],
                                            });
                                        }}
                                        className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                    >
                                        {SPECIALIST_TRACKS.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">Additional Tracks</label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {SPECIALIST_TRACKS.map((t) => {
                                            const active = (submitForm.data.professional_tracks || []).includes(t.id);
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => toggleTrack(t.id)}
                                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${active
                                                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                                        : 'bg-white text-[#4A4158] border-slate-200'
                                                        }`}
                                                >
                                                    {t.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <input
                                    type="text"
                                    value={submitForm.data.clinical_specialty}
                                    onChange={(e) => submitForm.setData('clinical_specialty', e.target.value)}
                                    placeholder="Specialty / Role Title (e.g. SRH Educator, Midwife)"
                                    className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                />

                                {(submitForm.data.primary_track === 'clinician_midwife' ||
                                    (submitForm.data.professional_tracks || []).includes('clinician_midwife')) && (
                                        <input
                                            type="text"
                                            value={submitForm.data.hpcz_registration_number}
                                            onChange={(e) => submitForm.setData('hpcz_registration_number', e.target.value)}
                                            placeholder="HPCZ / GNCZ Registration Number"
                                            className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                    )}

                                <textarea
                                    rows={2}
                                    value={submitForm.data.bio}
                                    onChange={(e) => submitForm.setData('bio', e.target.value)}
                                    placeholder="Short bio, organization/clinic affiliation & tools you'd like to help with..."
                                    className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                />

                                <button
                                    type="submit"
                                    disabled={submitForm.processing || !hasCv}
                                    className="w-full py-3 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Send className="w-4 h-4" />
                                    <span>
                                        {submitForm.processing
                                            ? 'Submitting...'
                                            : status === 'submitted'
                                                ? 'Update Submitted Dossier'
                                                : 'Submit CV & Credentials for Review'}
                                    </span>
                                </button>
                            </form>
                        )}
                    </div>
                )}

                {/* LOCKED TOOLS PREVIEW WHEN UNAPPROVED */}
                {!isApproved && (
                    <div className="bg-white/75 rounded-[22px] p-4 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#7A6F8A] flex items-center justify-center shrink-0">
                            <Lock className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs font-bold text-[#2D2638]">Management Tools Locked Until Approval</p>
                            <p className="text-[11px] text-[#7A6F8A] mt-0.5">
                                After reviewing your CV &amp; documents, Admin will grant access to the right tools for your role (E-Studio, Review &amp; Approve, Clinical Care, Luna Knowledge, or Community Mentorship).
                            </p>
                        </div>
                    </div>
                )}

                {/* APPROVED SPECIALIST WORKSPACE */}
                {isApproved && (
                    <>
                        {/* KPI CARDS (filtered to granted tools) */}
                        <div className="grid grid-cols-2 gap-2.5">
                            {canReview && (
                                <Link href="/portal/reviewer/queue" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                                    <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Pending Courses</span>
                                    <span className="text-2xl font-black text-[#7C3AED] block">{kpis.pending_courses || 0}</span>
                                    <span className="text-[10px] text-[#8A7F99] block">{kpis.pending_educators || 0} educators pending</span>
                                </Link>
                            )}

                            {canCare && (
                                <Link href="/portal/reviewer/care" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                                    <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Open Referrals</span>
                                    <span className="text-2xl font-black text-rose-600 block">{kpis.open_referrals || 0}</span>
                                    <span className="text-[10px] text-[#8A7F99] block">Clinical vouchers</span>
                                </Link>
                            )}

                            {canStudio && (
                                <Link href="/portal/reviewer/estudio" className="bg-white/85 rounded-[22px] p-4 space-y-1">
                                    <span className="text-[10.5px] font-bold text-[#7A6F8A] block">Verified Myths</span>
                                    <span className="text-2xl font-black text-emerald-600 block">{kpis.verified_myths || 0}</span>
                                    <span className="text-[10px] text-[#8A7F99] block">Fact-checked entries</span>
                                </Link>
                            )}

                            <Link href="/learn" className="bg-white/85 rounded-[22px] p-4 space-y-1">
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
                        {canCare && urgentReferrals.length > 0 && (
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
                        {canReview && (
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
                                            <p className="text-xs font-bold text-[#2D2638] leading-snug">{art.title}</p>
                                            <p className="text-[11px] text-[#7A6F8A] leading-snug">By {art.author?.name || 'Educator'}</p>
                                        </Link>
                                    ))
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>

            <AppModal open={showAccessModal} onClose={() => setShowAccessModal(false)} title="Your Active Tool Access">
                <div className="space-y-2">
                    {PORTAL_PERMISSIONS.map((perm) => {
                        const active = grantedPermissions.includes(perm.id);
                        return (
                            <div
                                key={perm.id}
                                className={`flex items-start justify-between gap-3 p-3 rounded-2xl border ${
                                    active ? 'bg-purple-50/70 border-purple-200' : 'bg-slate-50/70 border-slate-100 opacity-60'
                                }`}
                            >
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#2D2638]">{perm.label}</p>
                                    <p className="text-[10.5px] text-[#7A6F8A] mt-0.5">{perm.shortDesc}</p>
                                </div>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                        active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200/70 text-slate-500'
                                    }`}
                                >
                                    {active ? 'Active' : 'Locked'}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </AppModal>
        </MobileAppLayout>
    );
}
