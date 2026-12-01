import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import {
    BookOpen,
    Sparkles,
    UploadCloud,
    PenTool,
    HelpCircle,
    ShieldAlert,
    Plus,
    Trash2,
    Download,
    Layers,
    FileSpreadsheet,
    Video,
    Link2,
} from 'lucide-react';

function extractYouTubeId(url) {
    if (!url) return null;
    const match = String(url).match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    return match ? match[1] : null;
}

const EMPTY_QUESTION = () => ({
    question: '',
    options: ['', '', '', ''],
    correct_index: 0,
    explanation: '',
});

export default function EStudioPanel({
    categories = [],
    lessonsCount = 0,
    mythsCount = 0,
    estudioSummary = null,
    createRoute = 'portal.admin.estudio.create',
    smartUploadRoute = 'portal.admin.estudio.smart-upload',
    templateRoute = 'portal.admin.estudio.template',
    canFeature = true,
    submitVerb = 'Publish',
}) {
    const [studioMode, setStudioMode] = useState('smart');
    const [builderType, setBuilderType] = useState('course');
    const [videoSource, setVideoSource] = useState('youtube');

    // 1. Smart Upload Form (.xlsx, .csv, .json)
    const smartForm = useForm({
        file: null,
        category_id: categories[0]?.id || '',
        course_title: '',
        is_featured: canFeature,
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
        video_file: null,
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

    const handleSmartUpload = (e) => {
        e.preventDefault();
        smartForm.post(route(smartUploadRoute), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => smartForm.reset('file', 'course_title'),
        });
    };

    const handleCourseSubmit = (e) => {
        e.preventDefault();
        const hasAttachments = Array.isArray(courseForm.data.attachments) && courseForm.data.attachments.length > 0;
        const hasVideoFile = videoSource === 'upload' && Boolean(courseForm.data.video_file);
        courseForm.transform((data) => ({
            ...data,
            video_url: videoSource === 'youtube' ? data.video_url : '',
            video_file: videoSource === 'upload' ? data.video_file : null,
        }));
        courseForm.post(route(createRoute), {
            forceFormData: hasAttachments || hasVideoFile,
            preserveScroll: true,
            onSuccess: () => {
                courseForm.reset('title', 'summary', 'body_content', 'video_url', 'video_file', 'attachments');
                setVideoSource('youtube');
            },
        });
    };

    const handleQuizSubmit = (e) => {
        e.preventDefault();
        const cleaned = quizForm.data.quiz_questions.map((q) => ({
            ...q,
            options: q.options.map((o) => o.trim()).filter(Boolean),
        }));
        quizForm.transform((data) => ({ ...data, quiz_questions: cleaned }));
        quizForm.post(route(createRoute), {
            preserveScroll: true,
            onSuccess: () => {
                quizForm.reset('title', 'summary', 'course_title');
                quizForm.setData('quiz_questions', [EMPTY_QUESTION()]);
            },
        });
    };

    const handleMythSubmit = (e) => {
        e.preventDefault();
        mythForm.post(route(createRoute), {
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
        <div className="space-y-4">
            {/* E-Studio Header Banner */}
            <div className="bg-gradient-to-br from-[#5B21B6] via-[#7C3AED] to-[#9333EA] rounded-[26px] p-5 text-white shadow-md space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-base font-extrabold leading-tight">Mwezi E-Studio</h3>
                            <p className="text-xs text-purple-100 mt-0.5 leading-snug">
                                Create courses, quizzes &amp; myth busters
                            </p>
                        </div>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold whitespace-nowrap shrink-0">
                        {lessonsCount} Lessons · {mythsCount} Myths
                    </span>
                </div>

                {/* Mode Switcher: Smart Upload vs From Scratch */}
                <div className="grid grid-cols-2 gap-1.5 bg-black/20 p-1.5 rounded-2xl">
                    <button
                        type="button"
                        onClick={() => setStudioMode('smart')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition ${
                            studioMode === 'smart'
                                ? 'bg-white text-[#6D28D9] shadow-xs'
                                : 'text-purple-100 hover:bg-white/10'
                        }`}
                    >
                        <UploadCloud className="w-4 h-4 shrink-0" />
                        <span>Smart Upload</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setStudioMode('builder')}
                        className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition ${
                            studioMode === 'builder'
                                ? 'bg-white text-[#6D28D9] shadow-xs'
                                : 'text-purple-100 hover:bg-white/10'
                        }`}
                    >
                        <PenTool className="w-4 h-4 shrink-0" />
                        <span>From Scratch</span>
                    </button>
                </div>
            </div>

            {/* Unpacked Summary Card */}
            {estudioSummary && (
                <div className="bg-emerald-50/95 border border-emerald-200 rounded-[24px] p-4 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-800">
                        <Layers className="w-4 h-4 shrink-0" />
                        <h4 className="text-xs font-extrabold">Smart Upload Unpacked Successfully</h4>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                        <div className="bg-white rounded-2xl py-2.5 px-2 border border-emerald-100">
                            <span className="text-lg font-black text-[#7C3AED] block leading-none">{estudioSummary.modules_created || 0}</span>
                            <span className="text-[11px] font-bold text-[#6E637C] mt-1 block">Modules</span>
                        </div>
                        <div className="bg-white rounded-2xl py-2.5 px-2 border border-emerald-100">
                            <span className="text-lg font-black text-emerald-600 block leading-none">{estudioSummary.quizzes_created || 0}</span>
                            <span className="text-[11px] font-bold text-[#6E637C] mt-1 block">Quizzes</span>
                        </div>
                        <div className="bg-white rounded-2xl py-2.5 px-2 border border-emerald-100">
                            <span className="text-lg font-black text-rose-600 block leading-none">{estudioSummary.myths_created || 0}</span>
                            <span className="text-[11px] font-bold text-[#6E637C] mt-1 block">Myths</span>
                        </div>
                    </div>
                    {estudioSummary.course_titles?.length > 0 && (
                        <p className="text-xs text-emerald-800 leading-relaxed break-words">
                            Linked Course(s): <strong>{estudioSummary.course_titles.join(', ')}</strong>
                        </p>
                    )}
                </div>
            )}

            {/* MODE 1: SMART UPLOAD (Excel / CSV / JSON) */}
            {studioMode === 'smart' && (
                <div className="bg-white/95 backdrop-blur-xl rounded-[26px] p-5 border border-white shadow-2xs space-y-5">
                    <div className="space-y-1.5">
                        <h4 className="text-sm font-extrabold text-[#2D2638] flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-[#7C3AED] shrink-0" />
                            <span>Smart Unpack (Excel, CSV, or JSON)</span>
                        </h4>
                        <p className="text-xs text-[#6E637C] leading-relaxed">
                            Upload one file containing a linked course, quizzes, and myth busters. Linked courses are automatically split by module into standalone linked lessons.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <a
                            href={route(templateRoute, 'json')}
                            className="py-2.5 px-3 rounded-2xl bg-purple-50 hover:bg-purple-100 text-[#7C3AED] text-xs font-bold flex items-center justify-center gap-1.5 border border-purple-200 whitespace-nowrap transition"
                        >
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span>JSON Template</span>
                        </a>
                        <a
                            href={route(templateRoute, 'csv')}
                            className="py-2.5 px-3 rounded-2xl bg-slate-50 hover:bg-slate-100 text-[#2D2638] text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200 whitespace-nowrap transition"
                        >
                            <Download className="w-3.5 h-3.5 shrink-0" />
                            <span>CSV Template</span>
                        </a>
                    </div>

                    <form onSubmit={handleSmartUpload} className="space-y-4">
                        <div className="rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50/40 p-5 text-center space-y-3">
                            <UploadCloud className="w-8 h-8 text-[#7C3AED] mx-auto" />
                            <div className="space-y-1">
                                <p className="text-xs font-bold text-[#2D2638] break-all px-1">
                                    {smartForm.data.file ? smartForm.data.file.name : 'Select an Excel (.xlsx), CSV, or JSON file'}
                                </p>
                                <p className="text-[11px] text-[#7A6F8A]">
                                    Max 15 MB · Auto-unpacks modules, quizzes &amp; myths
                                </p>
                            </div>
                            <div className="pt-1">
                                <input
                                    type="file"
                                    required
                                    accept=".xlsx,.csv,.json,.txt"
                                    onChange={(e) => smartForm.setData('file', e.target.files?.[0] || null)}
                                    className="w-full max-w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9]"
                                />
                            </div>
                            {smartForm.errors.file && (
                                <p className="text-xs text-rose-600 font-semibold">{smartForm.errors.file}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="min-w-0">
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Default Category
                                </label>
                                <select
                                    required
                                    value={smartForm.data.category_id}
                                    onChange={(e) => smartForm.setData('category_id', e.target.value)}
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] font-medium text-[#2D2638] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                >
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="min-w-0">
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Course Name Override <span className="font-normal text-[#8A7F99]">(Optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={smartForm.data.course_title}
                                    onChange={(e) => smartForm.setData('course_title', e.target.value)}
                                    placeholder="Auto-detect from file"
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] text-[#2D2638] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>
                        </div>

                        {canFeature && (
                            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-[#4A4158] leading-snug cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={smartForm.data.is_featured}
                                    onChange={(e) => smartForm.setData('is_featured', e.target.checked)}
                                    className="mt-0.5 rounded text-[#7C3AED] focus:ring-purple-300 shrink-0"
                                />
                                <span>Feature the first unpacked module on the User Home Dashboard</span>
                            </label>
                        )}

                        <button
                            type="submit"
                            disabled={smartForm.processing || !smartForm.data.file}
                            className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-purple-300/40 transition active:scale-[0.98]"
                        >
                            {smartForm.processing ? 'Unpacking...' : `Smart Unpack & ${submitVerb}`}
                        </button>
                    </form>
                </div>
            )}

            {/* MODE 2: BUILD FROM SCRATCH (Course | Quiz | Myth Buster) */}
            {studioMode === 'builder' && (
                <div className="bg-white/95 backdrop-blur-xl rounded-[26px] p-5 border border-white shadow-2xs space-y-5">
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { id: 'course', label: 'Course', icon: BookOpen },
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
                                    className={`py-2.5 px-2 rounded-2xl text-xs font-bold flex flex-col items-center justify-center gap-1 border whitespace-nowrap transition ${
                                        active
                                            ? 'bg-purple-50 border-[#7C3AED] text-[#7C3AED] ring-2 ring-purple-200/60'
                                            : 'bg-slate-50 border-slate-200 text-[#5E546B]'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    <span>{t.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* BUILDER A: COURSE / MODULE */}
                    {builderType === 'course' && (
                        <form onSubmit={handleCourseSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Lesson or Module Title
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={courseForm.data.title}
                                    onChange={(e) => courseForm.setData('title', e.target.value)}
                                    placeholder="e.g. Module 1: Puberty & Body Changes"
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Category
                                    </label>
                                    <select
                                        required
                                        value={courseForm.data.category_id}
                                        onChange={(e) => courseForm.setData('category_id', e.target.value)}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    >
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Format
                                    </label>
                                    <select
                                        value={courseForm.data.format}
                                        onChange={(e) => courseForm.setData('format', e.target.value)}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    >
                                        <option value="article">Article / Lesson</option>
                                        <option value="step_by_step_guide">Step-by-Step Guide</option>
                                        <option value="video">Video Lesson</option>
                                        <option value="infographic">Infographic</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div className="sm:col-span-2 min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Parent Course Name <span className="font-normal text-[#8A7F99]">(Optional)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={courseForm.data.course_title}
                                        onChange={(e) => courseForm.setData('course_title', e.target.value)}
                                        placeholder="Link modules under one course"
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    />
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Module #
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={courseForm.data.module_order}
                                        onChange={(e) => courseForm.setData('module_order', Number(e.target.value))}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Short Summary
                                </label>
                                <textarea
                                    required
                                    rows={2}
                                    value={courseForm.data.summary}
                                    onChange={(e) => courseForm.setData('summary', e.target.value)}
                                    placeholder="Brief summary shown on course cards..."
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Lesson Content{' '}
                                    <span className="font-normal text-[#8A7F99]">
                                        {courseForm.data.format === 'video' ? '(Optional notes / transcript)' : '(Markdown supported)'}
                                    </span>
                                </label>
                                <textarea
                                    required={courseForm.data.format !== 'video'}
                                    rows={courseForm.data.format === 'video' ? 3 : 6}
                                    value={courseForm.data.body_content}
                                    onChange={(e) => courseForm.setData('body_content', e.target.value)}
                                    placeholder={
                                        courseForm.data.format === 'video'
                                            ? 'Optional key takeaways or transcript for this video lesson...'
                                            : 'Write the full lesson content...'
                                    }
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                                {courseForm.errors.body_content && (
                                    <p className="text-xs text-rose-600 font-semibold mt-1">{courseForm.errors.body_content}</p>
                                )}
                            </div>

                            {/* VIDEO SECTION: Primary YouTube Link + Optional Direct Video Upload */}
                            <div className="rounded-2xl bg-purple-50/45 border border-purple-100 p-3.5 space-y-3">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <label className="text-xs font-bold text-[#2D2638] flex items-center gap-1.5">
                                        <Video className="w-3.5 h-3.5 text-[#7C3AED]" />
                                        <span>
                                            Video Lesson Source{' '}
                                            <span className="font-normal text-[#8A7F99]">
                                                {courseForm.data.format === 'video' ? '(Required)' : '(Optional)'}
                                            </span>
                                        </span>
                                    </label>
                                    <div className="inline-flex rounded-full bg-white p-0.5 border border-purple-100">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setVideoSource('youtube');
                                                courseForm.setData('video_file', null);
                                            }}
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition ${
                                                videoSource === 'youtube'
                                                    ? 'bg-[#7C3AED] text-white shadow-2xs'
                                                    : 'text-[#5E546B] hover:text-[#2D2638]'
                                            }`}
                                        >
                                            <Link2 className="w-3 h-3" />
                                            <span>YouTube Link</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setVideoSource('upload');
                                                courseForm.setData('video_url', '');
                                            }}
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1 transition ${
                                                videoSource === 'upload'
                                                    ? 'bg-[#7C3AED] text-white shadow-2xs'
                                                    : 'text-[#5E546B] hover:text-[#2D2638]'
                                            }`}
                                        >
                                            <UploadCloud className="w-3 h-3" />
                                            <span>Upload Video</span>
                                        </button>
                                    </div>
                                </div>

                                {videoSource === 'youtube' ? (
                                    <div className="space-y-2">
                                        <input
                                            type="text"
                                            required={courseForm.data.format === 'video'}
                                            value={courseForm.data.video_url}
                                            onChange={(e) => courseForm.setData('video_url', e.target.value)}
                                            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                        />
                                        <p className="text-[11px] text-[#7A6F8A]">
                                            Recommended: Paste a YouTube link (watch, youtu.be, or Shorts) for fast, low-data streaming.
                                        </p>
                                        {extractYouTubeId(courseForm.data.video_url) && (
                                            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white border border-purple-100">
                                                <img
                                                    src={`https://img.youtube.com/vi/${extractYouTubeId(courseForm.data.video_url)}/mqdefault.jpg`}
                                                    alt="YouTube preview"
                                                    className="w-20 h-12 rounded-lg object-cover bg-slate-900 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <span className="text-[11px] font-bold text-emerald-700 block">
                                                        YouTube Video Detected
                                                    </span>
                                                    <span className="text-[10px] text-[#7A6F8A] truncate block">
                                                        Ready to embed in Learn Hub
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                        {courseForm.errors.video_url && (
                                            <p className="text-xs text-rose-600 font-semibold">{courseForm.errors.video_url}</p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <input
                                            type="file"
                                            required={courseForm.data.format === 'video'}
                                            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                                            onChange={(e) => courseForm.setData('video_file', e.target.files?.[0] || null)}
                                            className="w-full max-w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#7C3AED] file:text-white hover:file:bg-[#6D28D9]"
                                        />
                                        <p className="text-[11px] text-[#7A6F8A]">
                                            {courseForm.data.video_file
                                                ? `Selected: ${courseForm.data.video_file.name} (${(courseForm.data.video_file.size / (1024 * 1024)).toFixed(1)} MB)`
                                                : 'MP4, WebM, or MOV · Up to 100 MB (YouTube links load faster on mobile data)'}
                                        </p>
                                        {courseForm.errors.video_file && (
                                            <p className="text-xs text-rose-600 font-semibold">{courseForm.errors.video_file}</p>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        {courseForm.data.format === 'video' ? 'Duration (Mins)' : 'Read Time (Mins)'}
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={120}
                                        value={courseForm.data.read_time_minutes}
                                        onChange={(e) => courseForm.setData('read_time_minutes', Number(e.target.value))}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    />
                                </div>
                                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                                    <label className="block text-xs font-bold text-[#4A4158]">
                                        Attach Files <span className="font-normal text-[#8A7F99]">(Optional)</span>
                                    </label>
                                    <input
                                        type="file"
                                        multiple
                                        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.png,.jpg,.jpeg"
                                        onChange={(e) => courseForm.setData('attachments', Array.from(e.target.files || []))}
                                        className="w-full max-w-full text-xs text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-[11px] file:font-bold file:bg-purple-100 file:text-[#7C3AED]"
                                    />
                                    {(courseForm.errors.attachments || courseForm.errors['attachments.0']) && (
                                        <p className="text-xs text-rose-600 font-semibold">
                                            {courseForm.errors.attachments || courseForm.errors['attachments.0']}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {canFeature && (
                                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs text-[#4A4158] leading-snug cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={courseForm.data.is_featured}
                                        onChange={(e) => courseForm.setData('is_featured', e.target.checked)}
                                        className="mt-0.5 rounded text-[#7C3AED] shrink-0"
                                    />
                                    <span>Feature on User Home Dashboard</span>
                                </label>
                            )}

                            <button
                                type="submit"
                                disabled={courseForm.processing}
                                className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-md shadow-purple-300/40 transition active:scale-[0.98]"
                            >
                                {courseForm.processing ? 'Saving...' : `${submitVerb} Course / Module`}
                            </button>
                        </form>
                    )}

                    {/* BUILDER B: INTERACTIVE QUIZ */}
                    {builderType === 'quiz' && (
                        <form onSubmit={handleQuizSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Quiz Title
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={quizForm.data.title}
                                    onChange={(e) => quizForm.setData('title', e.target.value)}
                                    placeholder="e.g. Menstrual Hygiene Knowledge Check"
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Category
                                    </label>
                                    <select
                                        required
                                        value={quizForm.data.category_id}
                                        onChange={(e) => quizForm.setData('category_id', e.target.value)}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    >
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Link to Course <span className="font-normal text-[#8A7F99]">(Optional)</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={quizForm.data.course_title}
                                        onChange={(e) => quizForm.setData('course_title', e.target.value)}
                                        placeholder="Parent course name"
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Short Quiz Summary
                                </label>
                                <textarea
                                    required
                                    rows={2}
                                    value={quizForm.data.summary}
                                    onChange={(e) => quizForm.setData('summary', e.target.value)}
                                    placeholder="What will learners be tested on?"
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <div className="space-y-3.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold text-[#2D2638]">Questions ({quizForm.data.quiz_questions.length})</span>
                                    <span className="text-[11px] text-[#7A6F8A]">Select radio for correct answer</span>
                                </div>

                                {quizForm.data.quiz_questions.map((q, qIdx) => (
                                    <div key={qIdx} className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-extrabold text-[#7C3AED]">
                                                Question {qIdx + 1}
                                            </span>
                                            {quizForm.data.quiz_questions.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeQuizQuestion(qIdx)}
                                                    className="text-rose-500 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                        </div>
                                        <input
                                            type="text"
                                            required
                                            value={q.question}
                                            onChange={(e) => updateQuizQuestion(qIdx, 'question', e.target.value)}
                                            placeholder="Enter question text..."
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-[13px] bg-white"
                                        />
                                        <div className="space-y-2">
                                            {q.options.map((opt, optIdx) => (
                                                <div key={optIdx} className="flex items-center gap-2.5">
                                                    <input
                                                        type="radio"
                                                        name={`correct_${qIdx}`}
                                                        checked={Number(q.correct_index) === optIdx}
                                                        onChange={() => updateQuizQuestion(qIdx, 'correct_index', optIdx)}
                                                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 shrink-0"
                                                        title="Mark as correct answer"
                                                    />
                                                    <input
                                                        type="text"
                                                        required={optIdx < 2}
                                                        value={opt}
                                                        onChange={(e) => updateQuizOption(qIdx, optIdx, e.target.value)}
                                                        placeholder={`Option ${String.fromCharCode(65 + optIdx)}${optIdx >= 2 ? ' (optional)' : ''}`}
                                                        className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-200 text-[13px] bg-white"
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                        <input
                                            type="text"
                                            value={q.explanation}
                                            onChange={(e) => updateQuizQuestion(qIdx, 'explanation', e.target.value)}
                                            placeholder="Explanation shown after answering (optional)"
                                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                                        />
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    onClick={addQuizQuestion}
                                    className="w-full py-2.5 rounded-2xl border border-dashed border-purple-300 text-[#7C3AED] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-purple-50 transition"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Add Question</span>
                                </button>
                            </div>

                            <button
                                type="submit"
                                disabled={quizForm.processing}
                                className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-md shadow-purple-300/40 transition active:scale-[0.98]"
                            >
                                {quizForm.processing ? 'Saving Quiz...' : `${submitVerb} Interactive Quiz`}
                            </button>
                        </form>
                    )}

                    {/* BUILDER C: MYTH BUSTER */}
                    {builderType === 'myth' && (
                        <form onSubmit={handleMythSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Category
                                    </label>
                                    <select
                                        required
                                        value={mythForm.data.category_id}
                                        onChange={(e) => mythForm.setData('category_id', e.target.value)}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    >
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                        Language
                                    </label>
                                    <select
                                        value={mythForm.data.locale}
                                        onChange={(e) => mythForm.setData('locale', e.target.value)}
                                        className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                    >
                                        <option value="en">English (en)</option>
                                        <option value="bem">Bemba (bem)</option>
                                        <option value="nya">Nyanja (nya)</option>
                                        <option value="ton">Tonga (ton)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Myth Statement
                                </label>
                                <textarea
                                    required
                                    rows={2}
                                    value={mythForm.data.myth_statement}
                                    onChange={(e) => mythForm.setData('myth_statement', e.target.value)}
                                    placeholder="e.g. Girls should not bathe during their periods"
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1.5">
                                    Verified Medical Fact
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    value={mythForm.data.fact_explanation}
                                    onChange={(e) => mythForm.setData('fact_explanation', e.target.value)}
                                    placeholder="Write the clear, medically accurate fact..."
                                    className="w-full px-3.5 py-3 rounded-2xl border border-slate-200 text-[13px] bg-white focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={mythForm.processing}
                                className="w-full py-3.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs sm:text-sm font-bold shadow-md shadow-purple-300/40 transition active:scale-[0.98]"
                            >
                                {mythForm.processing ? 'Saving Myth Buster...' : `${submitVerb} Myth Buster`}
                            </button>
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}
