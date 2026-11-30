import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import EStudioPanel from '@/Components/EStudioPanel';
import {
    BookOpen,
    Clock,
    CheckCircle2,
    Trash2,
    Sparkles,
    ExternalLink,
} from 'lucide-react';

export default function EducatorStudio({
    educatorStatus = 'none',
    educatorBio = '',
    resources = [],
    categories = [],
    mythsCount = 0,
    estudioSummary = null,
}) {
    const { auth, flash = {}, errors = {} } = usePage().props;
    const isAdmin = auth?.user?.role === 'admin';
    const [bioInput, setBioInput] = useState(educatorBio || '');
    const [applying, setApplying] = useState(false);

    const handleApply = (e) => {
        e.preventDefault();
        setApplying(true);
        router.post(
            route('educator.apply'),
            { educator_bio: bioInput },
            {
                preserveScroll: true,
                onFinish: () => setApplying(false),
            }
        );
    };

    const handleDeleteResource = (resourceId) => {
        if (!window.confirm('Delete this learning material?')) return;
        router.delete(route('educator.resources.destroy', resourceId), { preserveScroll: true });
    };

    return (
        <MobileAppLayout title="E-Studio" subtitle="Educator Content Studio" backUrl="/learn">
            <Head title="E-Studio - Mwezi Platform" />

            <div className="space-y-4 pb-8">
                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {educatorStatus !== 'approved' ? (
                    <div className="bg-white/90 backdrop-blur-xl rounded-[26px] p-5 border border-white shadow-2xs space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#7C3AED] flex items-center justify-center shrink-0">
                                <Sparkles className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-sm font-extrabold text-[#2D2638]">
                                    {educatorStatus === 'pending'
                                        ? 'E-Studio Application Under Review'
                                        : 'Apply for E-Studio Educator Access'}
                                </h2>
                                <p className="text-xs text-[#6E637C] mt-0.5">
                                    Create courses, interactive quizzes, and myth busters for Mwezi learners.
                                </p>
                            </div>
                        </div>

                        {educatorStatus === 'pending' ? (
                            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-800 space-y-1">
                                <p className="font-bold">Your application is pending Admin or Clinician approval.</p>
                                <p>Once approved, you will unlock full E-Studio Smart Upload and Builder tools here.</p>
                            </div>
                        ) : (
                            <form onSubmit={handleApply} className="space-y-3.5">
                                <div>
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Your Background &amp; Teaching Focus
                                    </label>
                                    <textarea
                                        required
                                        minLength={15}
                                        rows={4}
                                        value={bioInput}
                                        onChange={(e) => setBioInput(e.target.value)}
                                        placeholder="Tell us about your menstrual health, teaching, nursing, or community facilitation experience..."
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    />
                                    {errors.educator_bio && (
                                        <p className="text-xs text-rose-600 mt-1">{errors.educator_bio}</p>
                                    )}
                                </div>
                                <button
                                    type="submit"
                                    disabled={applying}
                                    className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shadow-md shadow-purple-300/40 transition"
                                >
                                    {applying ? 'Submitting Application...' : 'Apply for E-Studio Access'}
                                </button>
                            </form>
                        )}
                    </div>
                ) : (
                    <>
                        {/* HARMONIZED E-STUDIO PANEL */}
                        <EStudioPanel
                            categories={categories}
                            lessonsCount={resources.length}
                            mythsCount={mythsCount}
                            estudioSummary={estudioSummary}
                            createRoute="educator.estudio.create"
                            smartUploadRoute="educator.estudio.smart-upload"
                            templateRoute="educator.estudio.template"
                            canFeature={isAdmin}
                            submitVerb={isAdmin ? 'Publish' : 'Submit for Review'}
                        />

                        {/* MY CREATED MATERIALS */}
                        <div className="space-y-2.5 pt-2">
                            <div className="flex items-center justify-between px-1">
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">
                                    My E-Studio Materials ({resources.length})
                                </h3>
                            </div>

                            {resources.length === 0 ? (
                                <div className="bg-white/85 rounded-[24px] p-6 text-center border border-white space-y-1.5">
                                    <BookOpen className="w-6 h-6 text-[#8A7F99] mx-auto" />
                                    <p className="text-xs font-bold text-[#2D2638]">No materials created yet</p>
                                    <p className="text-[11px] text-[#6E637C]">
                                        Use Smart Upload or Build from Scratch above to create your first course or quiz.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {resources.map((res) => (
                                        <div
                                            key={res.id}
                                            className="bg-white/90 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <div className="flex items-center flex-wrap gap-1.5 mb-1">
                                                        <span className="text-[10px] font-bold uppercase text-[#7C3AED]">
                                                            {res.category?.name || 'General'} · {res.format?.replace(/_/g, ' ')}
                                                        </span>
                                                        {res.course_title && (
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-[#7C3AED]">
                                                                Mod {res.module_order || 1}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-sm font-bold text-[#2D2638] leading-snug">{res.title}</p>
                                                    {res.course_title && (
                                                        <p className="text-[11px] text-[#7A6F8A] mt-0.5">
                                                            Course: {res.course_title}
                                                        </p>
                                                    )}
                                                </div>
                                                <span
                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                                        res.review_status === 'approved'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : res.review_status === 'rejected'
                                                                ? 'bg-rose-50 text-rose-700'
                                                                : 'bg-amber-50 text-amber-700'
                                                    }`}
                                                >
                                                    {res.review_status === 'pending_medical_review' ? 'Pending Review' : res.review_status}
                                                </span>
                                            </div>

                                            <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                                                <span className="inline-flex items-center gap-1 text-[11px] text-[#8A7F99]">
                                                    <Clock className="w-3 h-3" />
                                                    <span>{res.read_time_minutes || 5} min</span>
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    {res.review_status === 'approved' && (
                                                        <Link
                                                            href={`/learn/article/${res.slug}`}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 text-[#7C3AED] text-[11px] font-bold hover:bg-purple-100 transition"
                                                        >
                                                            <span>View</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </Link>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteResource(res.id)}
                                                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                                                        title="Delete material"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>
        </MobileAppLayout>
    );
}
