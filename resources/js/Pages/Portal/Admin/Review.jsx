import React, { useState } from 'react';
import { Head, Link, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Stethoscope,
    Building2,
    BookOpen,
    Sparkles,
    CheckCircle2,
    MapPin,
    ExternalLink,
    UploadCloud,
    PenTool,
    HelpCircle,
    ShieldAlert,
    Plus,
    Trash2,
    Download,
    Layers,
    FileSpreadsheet,
} from 'lucide-react';

const EMPTY_QUESTION = () => ({
    question: '',
    options: ['', '', '', ''],
    correct_index: 0,
    explanation: '',
});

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

    // E-Studio mode: 'smart' (Smart Upload) | 'builder' (Build from Scratch)
    const [studioMode, setStudioMode] = useState('smart');
    // Builder sub-type: 'course' | 'quiz' | 'myth'
    const [builderType, setBuilderType] = useState('course');

    // 1. Smart Upload Form (.xlsx, .csv, .json)
    const smartForm = useForm({
        file: null,
        category_id: categories[0]?.id || '',
        course_title: '',
        is_featured: true,
    });

    // 2. Build from Scratch: Course / Module Form
    const courseForm = useForm({
        item_type: 'course',
        category_id: categories[0]?.id || '',
        title: '',
        format: 'article',
        course_title: '',
        module_order: 1,
        summary: '',
        body_content: '',
        video_url: '',
        read_time_minutes: 5,
        is_featured: false,
        attachments: [],
    });

    // 3. Build from Scratch: Interactive Quiz Form
    const quizForm = useForm({
        item_type: 'quiz',
        category_id: categories[0]?.id || '',
        title: '',
        course_title: '',
        module_order: 6,
        summary: '',
        read_time_minutes: 5,
        quiz_questions: [EMPTY_QUESTION()],
    });

    // 4. Build from Scratch: Myth Buster Form
    const mythForm = useForm({
        item_type: 'myth',
        category_id: categories[0]?.id || '',
        myth_statement: '',
        fact_explanation: '',
        locale: 'en',
    });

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

    const handleSmartUpload = (e) => {
        e.preventDefault();
        smartForm.post(route('portal.admin.estudio.smart-upload'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => smartForm.reset('file', 'course_title'),
        });
    };

    const handleCourseSubmit = (e) => {
        e.preventDefault();
        const hasFiles = Array.isArray(courseForm.data.attachments) && courseForm.data.attachments.length > 0;
        courseForm.post(route('portal.admin.estudio.create'), {
            forceFormData: hasFiles,
            preserveScroll: true,
            onSuccess: () => courseForm.reset('title', 'summary', 'body_content', 'video_url', 'attachments'),
        });
    };

    const handleQuizSubmit = (e) => {
        e.preventDefault();
        const cleaned = quizForm.data.quiz_questions.map((q) => ({
            ...q,
            options: q.options.map((o) => o.trim()).filter(Boolean),
        }));
        quizForm.transform((data) => ({ ...data, quiz_questions: cleaned }));
        quizForm.post(route('portal.admin.estudio.create'), {
            preserveScroll: true,
            onSuccess: () => {
                quizForm.reset('title', 'summary', 'course_title');
                quizForm.setData('quiz_questions', [EMPTY_QUESTION()]);
            },
        });
    };

    const handleMythSubmit = (e) => {
        e.preventDefault();
        mythForm.post(route('portal.admin.estudio.create'), {
            preserveScroll: true,
            onSuccess: () => mythForm.reset('myth_statement', 'fact_explanation'),
        });
    };

    const updateQuizQuestion = (qIdx, field, value) => {
        const next = [...quizForm.data.quiz_questions];
        next[qIdx] = { ...next[qIdx], [field]: value };
        quizForm.setData('quiz_questions', next);
    };

    const updateQuizOption = (qIdx, optIdx, value) => {
        const next = [...quizForm.data.quiz_questions];
        const opts = [...next[qIdx].options];
        opts[optIdx] = value;
        next[qIdx] = { ...next[qIdx], options: opts };
        quizForm.setData('quiz_questions', next);
    };

    const addQuizQuestion = () => {
        quizForm.setData('quiz_questions', [...quizForm.data.quiz_questions, EMPTY_QUESTION()]);
    };

    const removeQuizQuestion = (qIdx) => {
        if (quizForm.data.quiz_questions.length <= 1) return;
        quizForm.setData(
            'quiz_questions',
            quizForm.data.quiz_questions.filter((_, idx) => idx !== qIdx)
        );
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

                {/* TAB 4: E-STUDIO (Smart Upload + Build From Scratch) */}
                {activeTab === 'estudio' && (
                    <div className="space-y-3.5">
                        {/* E-Studio Header Banner */}
                        <div className="bg-gradient-to-br from-[#5B21B6] via-[#7C3AED] to-[#9333EA] rounded-[24px] p-4 text-white shadow-md space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2">
                                    <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                                        <Sparkles className="w-4 h-4 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-extrabold leading-tight">Mwezi E-Studio</h3>
                                        <p className="text-[10.5px] text-purple-100">
                                            Courses, Interactive Quizzes &amp; Myth Busters
                                        </p>
                                    </div>
                                </div>
                                <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-bold">
                                    {approvedArticles.length} Lessons · {mythsCount} Myths
                                </span>
                            </div>

                            {/* Mode Switcher: Smart Upload vs Build from Scratch */}
                            <div className="grid grid-cols-2 gap-1.5 bg-black/20 p-1 rounded-2xl">
                                <button
                                    type="button"
                                    onClick={() => setStudioMode('smart')}
                                    className={`py-2 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1.5 transition ${
                                        studioMode === 'smart'
                                            ? 'bg-white text-[#6D28D9] shadow-xs'
                                            : 'text-purple-100 hover:bg-white/10'
                                    }`}
                                >
                                    <UploadCloud className="w-3.5 h-3.5" />
                                    <span>Smart Upload</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStudioMode('builder')}
                                    className={`py-2 px-3 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1.5 transition ${
                                        studioMode === 'builder'
                                            ? 'bg-white text-[#6D28D9] shadow-xs'
                                            : 'text-purple-100 hover:bg-white/10'
                                    }`}
                                >
                                    <PenTool className="w-3.5 h-3.5" />
                                    <span>Build from Scratch</span>
                                </button>
                            </div>
                        </div>

                        {/* Unpacked Summary Card (when Smart Upload finishes) */}
                        {estudioSummary && (
                            <div className="bg-emerald-50/90 border border-emerald-200 rounded-3xl p-4 space-y-2">
                                <div className="flex items-center space-x-2 text-emerald-800">
                                    <Layers className="w-4 h-4 shrink-0" />
                                    <h4 className="text-xs font-extrabold">Smart Upload Unpacked Successfully</h4>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-white rounded-2xl p-2 border border-emerald-100">
                                        <span className="text-base font-black text-[#7C3AED] block">{estudioSummary.modules_created || 0}</span>
                                        <span className="text-[10px] font-bold text-[#6E637C]">Modules</span>
                                    </div>
                                    <div className="bg-white rounded-2xl p-2 border border-emerald-100">
                                        <span className="text-base font-black text-emerald-600 block">{estudioSummary.quizzes_created || 0}</span>
                                        <span className="text-[10px] font-bold text-[#6E637C]">Quizzes</span>
                                    </div>
                                    <div className="bg-white rounded-2xl p-2 border border-emerald-100">
                                        <span className="text-base font-black text-rose-600 block">{estudioSummary.myths_created || 0}</span>
                                        <span className="text-[10px] font-bold text-[#6E637C]">Myths</span>
                                    </div>
                                </div>
                                {estudioSummary.course_titles?.length > 0 && (
                                    <p className="text-[11px] text-emerald-800">
                                        Linked Course(s): <strong>{estudioSummary.course_titles.join(', ')}</strong>
                                    </p>
                                )}
                            </div>
                        )}

                        {/* MODE 1: SMART UPLOAD (Excel / CSV / JSON) */}
                        {studioMode === 'smart' && (
                            <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs space-y-3.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h4 className="text-xs font-extrabold text-[#2D2638] flex items-center gap-1.5">
                                            <FileSpreadsheet className="w-4 h-4 text-[#7C3AED]" />
                                            <span>Smart Unpack (Excel, CSV, or JSON)</span>
                                        </h4>
                                        <p className="text-[11px] text-[#6E637C] mt-0.5 leading-relaxed">
                                            Upload a single file containing a full linked course, quizzes, and myth busters. Linked courses are automatically split by module/section into standalone linked lessons.
                                        </p>
                                    </div>
                                </div>

                                {/* Download Starter Templates */}
                                <div className="flex items-center gap-2">
                                    <a
                                        href={route('portal.admin.estudio.template', 'json')}
                                        className="flex-1 py-2 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#7C3AED] text-[11px] font-bold flex items-center justify-center gap-1.5 border border-purple-200 transition"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>JSON Template</span>
                                    </a>
                                    <a
                                        href={route('portal.admin.estudio.template', 'csv')}
                                        className="flex-1 py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-[#2D2638] text-[11px] font-bold flex items-center justify-center gap-1.5 border border-slate-200 transition"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>CSV / Excel Template</span>
                                    </a>
                                </div>

                                <form onSubmit={handleSmartUpload} className="space-y-3">
                                    <div className="rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50/40 p-4 text-center space-y-2">
                                        <UploadCloud className="w-7 h-7 text-[#7C3AED] mx-auto" />
                                        <p className="text-xs font-bold text-[#2D2638]">
                                            {smartForm.data.file ? smartForm.data.file.name : 'Choose Excel (.xlsx), CSV (.csv), or JSON (.json)'}
                                        </p>
                                        <input
                                            type="file"
                                            required
                                            accept=".xlsx,.csv,.json,.txt"
                                            onChange={(e) => smartForm.setData('file', e.target.files?.[0] || null)}
                                            className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9]"
                                        />
                                        {smartForm.errors.file && (
                                            <p className="text-[11px] text-rose-600 font-semibold">{smartForm.errors.file}</p>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="block text-[10.5px] font-bold text-[#5E546B] mb-1">
                                                Default Category
                                            </label>
                                            <select
                                                required
                                                value={smartForm.data.category_id}
                                                onChange={(e) => smartForm.setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                {categories.map((c) => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-[10.5px] font-bold text-[#5E546B] mb-1">
                                                Course Name (Optional Override)
                                            </label>
                                            <input
                                                type="text"
                                                value={smartForm.data.course_title}
                                                onChange={(e) => smartForm.setData('course_title', e.target.value)}
                                                placeholder="Auto-detect from file"
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                        </div>
                                    </div>

                                    <label className="flex items-center space-x-2 text-xs text-[#5E546B]">
                                        <input
                                            type="checkbox"
                                            checked={smartForm.data.is_featured}
                                            onChange={(e) => smartForm.setData('is_featured', e.target.checked)}
                                            className="rounded text-[#7C3AED]"
                                        />
                                        <span>Feature first unpacked module on User Home Dashboard</span>
                                    </label>

                                    <button
                                        type="submit"
                                        disabled={smartForm.processing || !smartForm.data.file}
                                        className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-bold shadow-sm transition"
                                    >
                                        {smartForm.processing ? 'Unpacking & Publishing...' : 'Smart Unpack & Publish'}
                                    </button>
                                </form>
                            </div>
                        )}

                        {/* MODE 2: BUILD FROM SCRATCH (Course | Quiz | Myth Buster) */}
                        {studioMode === 'builder' && (
                            <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs space-y-3.5">
                                {/* 3-way Content Type Selector */}
                                <div className="grid grid-cols-3 gap-1.5">
                                    {[
                                        { id: 'course', label: 'Course / Mod', icon: BookOpen },
                                        { id: 'quiz', label: 'Quiz', icon: HelpCircle },
                                        { id: 'myth', label: 'Myth Buster', icon: ShieldAlert },
                                    ].map((t) => {
                                        const Icon = t.icon;
                                        const active = builderType === t.id;
                                        return (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => setBuilderType(t.id)}
                                                className={`py-2 px-2 rounded-2xl text-[11px] font-bold flex items-center justify-center space-x-1 border transition ${
                                                    active
                                                        ? 'bg-purple-50 border-[#7C3AED] text-[#7C3AED]'
                                                        : 'bg-slate-50 border-slate-200 text-[#5E546B]'
                                                }`}
                                            >
                                                <Icon className="w-3.5 h-3.5" />
                                                <span>{t.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* BUILDER A: COURSE / MODULE */}
                                {builderType === 'course' && (
                                    <form onSubmit={handleCourseSubmit} className="space-y-3">
                                        <input
                                            type="text"
                                            required
                                            value={courseForm.data.title}
                                            onChange={(e) => courseForm.setData('title', e.target.value)}
                                            placeholder="Lesson or Module Title"
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            <select
                                                required
                                                value={courseForm.data.category_id}
                                                onChange={(e) => courseForm.setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                {categories.map((c) => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                            <select
                                                value={courseForm.data.format}
                                                onChange={(e) => courseForm.setData('format', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                <option value="article">Article / Lesson</option>
                                                <option value="step_by_step_guide">Step-by-Step Guide</option>
                                                <option value="video">Video Lesson</option>
                                                <option value="infographic">Infographic</option>
                                            </select>
                                        </div>

                                        {/* Optional Linked Course Grouping */}
                                        <div className="grid grid-cols-3 gap-2">
                                            <input
                                                type="text"
                                                value={courseForm.data.course_title}
                                                onChange={(e) => courseForm.setData('course_title', e.target.value)}
                                                placeholder="Link to Course Name (optional)"
                                                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                            <input
                                                type="number"
                                                min={1}
                                                max={100}
                                                value={courseForm.data.module_order}
                                                onChange={(e) => courseForm.setData('module_order', Number(e.target.value))}
                                                placeholder="Mod #"
                                                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                        </div>

                                        <textarea
                                            required
                                            rows={2}
                                            value={courseForm.data.summary}
                                            onChange={(e) => courseForm.setData('summary', e.target.value)}
                                            placeholder="Short summary shown on course cards..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <textarea
                                            required
                                            rows={5}
                                            value={courseForm.data.body_content}
                                            onChange={(e) => courseForm.setData('body_content', e.target.value)}
                                            placeholder="Full lesson content (Markdown supported)..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <div className="grid grid-cols-3 gap-2">
                                            <input
                                                type="url"
                                                value={courseForm.data.video_url}
                                                onChange={(e) => courseForm.setData('video_url', e.target.value)}
                                                placeholder="Video URL (optional)"
                                                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                            <input
                                                type="number"
                                                min={1}
                                                max={120}
                                                value={courseForm.data.read_time_minutes}
                                                onChange={(e) => courseForm.setData('read_time_minutes', Number(e.target.value))}
                                                placeholder="Mins"
                                                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[10.5px] font-semibold text-[#5E546B] mb-1">
                                                Attach Downloadable Files (PDF, DOCX, PPTX, TXT, Images)
                                            </label>
                                            <input
                                                type="file"
                                                multiple
                                                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg"
                                                onChange={(e) => courseForm.setData('attachments', Array.from(e.target.files || []))}
                                                className="w-full text-xs"
                                            />
                                        </div>
                                        <label className="flex items-center space-x-2 text-xs text-[#5E546B]">
                                            <input
                                                type="checkbox"
                                                checked={courseForm.data.is_featured}
                                                onChange={(e) => courseForm.setData('is_featured', e.target.checked)}
                                                className="rounded text-[#7C3AED]"
                                            />
                                            <span>Feature on User Home Dashboard</span>
                                        </label>
                                        <button
                                            type="submit"
                                            disabled={courseForm.processing}
                                            className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-sm"
                                        >
                                            {courseForm.processing ? 'Publishing...' : 'Publish Course / Module'}
                                        </button>
                                    </form>
                                )}

                                {/* BUILDER B: INTERACTIVE QUIZ */}
                                {builderType === 'quiz' && (
                                    <form onSubmit={handleQuizSubmit} className="space-y-3">
                                        <input
                                            type="text"
                                            required
                                            value={quizForm.data.title}
                                            onChange={(e) => quizForm.setData('title', e.target.value)}
                                            placeholder="Quiz Title (e.g. Menstrual Hygiene Knowledge Check)"
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <div className="grid grid-cols-2 gap-2">
                                            <select
                                                required
                                                value={quizForm.data.category_id}
                                                onChange={(e) => quizForm.setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                {categories.map((c) => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                value={quizForm.data.course_title}
                                                onChange={(e) => quizForm.setData('course_title', e.target.value)}
                                                placeholder="Link to Course (optional)"
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            />
                                        </div>
                                        <textarea
                                            required
                                            rows={2}
                                            value={quizForm.data.summary}
                                            onChange={(e) => quizForm.setData('summary', e.target.value)}
                                            placeholder="Short quiz description..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />

                                        {/* Dynamic Questions List */}
                                        <div className="space-y-3">
                                            {quizForm.data.quiz_questions.map((q, qIdx) => (
                                                <div key={qIdx} className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[11px] font-extrabold text-[#7C3AED]">
                                                            Question {qIdx + 1}
                                                        </span>
                                                        {quizForm.data.quiz_questions.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => removeQuizQuestion(qIdx)}
                                                                className="text-rose-500 hover:text-rose-700 p-1"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={q.question}
                                                        onChange={(e) => updateQuizQuestion(qIdx, 'question', e.target.value)}
                                                        placeholder="Enter question text..."
                                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                                    />
                                                    <div className="space-y-1.5">
                                                        {q.options.map((opt, optIdx) => (
                                                            <div key={optIdx} className="flex items-center gap-2">
                                                                <input
                                                                    type="radio"
                                                                    name={`correct_${qIdx}`}
                                                                    checked={Number(q.correct_index) === optIdx}
                                                                    onChange={() => updateQuizQuestion(qIdx, 'correct_index', optIdx)}
                                                                    className="text-emerald-600 focus:ring-emerald-500"
                                                                    title="Mark as correct answer"
                                                                />
                                                                <input
                                                                    type="text"
                                                                    required={optIdx < 2}
                                                                    value={opt}
                                                                    onChange={(e) => updateQuizOption(qIdx, optIdx, e.target.value)}
                                                                    placeholder={`Option ${String.fromCharCode(65 + optIdx)}${optIdx >= 2 ? ' (optional)' : ''}`}
                                                                    className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs bg-white"
                                                                />
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <input
                                                        type="text"
                                                        value={q.explanation}
                                                        onChange={(e) => updateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                                        placeholder="Explanation shown after answering (optional)"
                                                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-[11px] bg-white"
                                                    />
                                                </div>
                                            ))}

                                            <button
                                                type="button"
                                                onClick={addQuizQuestion}
                                                className="w-full py-2 rounded-xl border border-dashed border-purple-300 text-[#7C3AED] text-xs font-bold flex items-center justify-center gap-1 hover:bg-purple-50 transition"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                <span>Add Question</span>
                                            </button>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={quizForm.processing}
                                            className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-sm"
                                        >
                                            {quizForm.processing ? 'Publishing Quiz...' : 'Publish Interactive Quiz'}
                                        </button>
                                    </form>
                                )}

                                {/* BUILDER C: MYTH BUSTER */}
                                {builderType === 'myth' && (
                                    <form onSubmit={handleMythSubmit} className="space-y-3">
                                        <div className="grid grid-cols-2 gap-2">
                                            <select
                                                required
                                                value={mythForm.data.category_id}
                                                onChange={(e) => mythForm.setData('category_id', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                {categories.map((c) => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                            <select
                                                value={mythForm.data.locale}
                                                onChange={(e) => mythForm.setData('locale', e.target.value)}
                                                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                            >
                                                <option value="en">English (en)</option>
                                                <option value="bem">Bemba (bem)</option>
                                                <option value="nya">Nyanja (nya)</option>
                                                <option value="ton">Tonga (ton)</option>
                                            </select>
                                        </div>
                                        <textarea
                                            required
                                            rows={2}
                                            value={mythForm.data.myth_statement}
                                            onChange={(e) => mythForm.setData('myth_statement', e.target.value)}
                                            placeholder="Myth Statement (e.g. Girls should not bathe during their periods)"
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <textarea
                                            required
                                            rows={3}
                                            value={mythForm.data.fact_explanation}
                                            onChange={(e) => mythForm.setData('fact_explanation', e.target.value)}
                                            placeholder="Verified Medical Fact Explanation..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                        <button
                                            type="submit"
                                            disabled={mythForm.processing}
                                            className="w-full py-3 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-sm"
                                        >
                                            {mythForm.processing ? 'Publishing Myth Buster...' : 'Publish Myth Buster'}
                                        </button>
                                    </form>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
