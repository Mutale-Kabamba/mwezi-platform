import React, { useState, useEffect, useMemo } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import {
    Search,
    CheckCircle2,
    ChevronRight,
    Play,
    FileText,
    ListChecks,
    Image as ImageIcon,
    Volume2,
    Sparkles,
    BookOpen,
    HelpCircle,
} from 'lucide-react';

function getYouTubeThumbnail(url) {
    if (!url) return null;
    const match = String(url).match(
        /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
    );
    return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
}

const FORMAT_META = {
    video: {
        label: 'Video',
        icon: Play,
        tint: 'bg-purple-50 text-[#7C3AED]',
        coverBg: 'bg-gradient-to-br from-[#6D28D9] to-[#9333EA] text-white',
    },
    checklist: {
        label: 'Checklist',
        icon: ListChecks,
        tint: 'bg-emerald-50 text-emerald-600',
        coverBg: 'bg-gradient-to-br from-emerald-50 to-teal-100/90 text-emerald-700 border border-emerald-200/70',
    },
    step_by_step_guide: {
        label: 'Guide',
        icon: ListChecks,
        tint: 'bg-indigo-50 text-indigo-600',
        coverBg: 'bg-gradient-to-br from-indigo-50 to-purple-100/90 text-indigo-700 border border-indigo-200/70',
    },
    infographic: {
        label: 'Visual',
        icon: ImageIcon,
        tint: 'bg-amber-50 text-amber-600',
        coverBg: 'bg-gradient-to-br from-amber-50 to-orange-100/90 text-amber-700 border border-amber-200/70',
    },
    audio_guide: {
        label: 'Audio',
        icon: Volume2,
        tint: 'bg-rose-50 text-rose-500',
        coverBg: 'bg-gradient-to-br from-rose-50 to-pink-100/90 text-rose-600 border border-rose-200/70',
    },
    quiz: {
        label: 'Quiz',
        icon: HelpCircle,
        tint: 'bg-purple-50 text-[#7C3AED]',
        coverBg: 'bg-gradient-to-br from-purple-50 to-fuchsia-100/90 text-[#6D28D9] border border-purple-200/70',
    },
    article: {
        label: 'Read',
        icon: BookOpen,
        tint: 'bg-slate-100/90 text-[#5E546B]',
        coverBg: 'bg-gradient-to-br from-[#F3EEFC] to-[#E9DFFC] text-[#6D28D9] border border-purple-200/70',
    },
};

export default function LearnIndex({
    categories = [],
    resources = [],
    userProgress = {},
    selectedCategory = null,
    selectedPersona = null,
    parentPersona = null,
    search = '',
    currentLocale = 'en',
    mythsCount = 4,
}) {
    const { locale } = useTranslation();
    const [searchTerm, setSearchTerm] = useState(search);

    useEffect(() => {
        if (locale && locale !== currentLocale) {
            router.get(
                route('learn.index'),
                {
                    category: selectedCategory,
                    search: searchTerm,
                    locale: locale,
                },
                { preserveState: true, preserveScroll: true }
            );
        }
    }, [locale]);

    const handleSearch = (e) => {
        e.preventDefault();
        router.get(
            route('learn.index'),
            {
                category: selectedCategory,
                search: searchTerm,
                locale: locale || currentLocale,
            },
            { preserveState: true }
        );
    };

    const handleCategoryClick = (slug) => {
        const newCategory = selectedCategory === slug ? null : slug;
        router.get(
            route('learn.index'),
            {
                category: newCategory,
                persona: selectedPersona,
                search: searchTerm,
                locale: locale || currentLocale,
            },
            { preserveState: true, preserveScroll: true, only: ['resources', 'selectedCategory', 'selectedPersona'] }
        );
    };

    const handlePersonaClick = (personaValue) => {
        const nextPersona = selectedPersona === personaValue ? null : personaValue;
        router.get(
            route('learn.index'),
            {
                persona: nextPersona,
                category: null,
                search: searchTerm,
                locale: locale || currentLocale,
            },
            { preserveState: true, preserveScroll: true, only: ['resources', 'selectedCategory', 'selectedPersona'] }
        );
    };

    const { completedCount, progressPercent } = useMemo(() => {
        const total = resources.length || 0;
        const done = resources.filter((r) => Boolean(userProgress[r.id]?.completed_at)).length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        return { completedCount: done, progressPercent: pct };
    }, [resources, userProgress]);

    return (
        <MobileAppLayout title="Learn" subtitle="Verified guides & lessons">
            <Head title="Learn - Mwezi" />

            <div className="space-y-4 pb-8">
                {/* 1. MINIMAL SEARCH BAR */}
                <form onSubmit={handleSearch} className="relative">
                    <Search className="w-4 h-4 text-[#9B90AB] absolute left-3.5 top-3" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search lessons..."
                        className="w-full pl-10 pr-4 py-2.5 bg-white/85 backdrop-blur-xl border border-white rounded-full text-xs text-[#2D2638] placeholder:text-[#9B90AB] focus:outline-none focus:bg-white focus:ring-2 focus:ring-purple-200/80 shadow-[0_4px_16px_-8px_rgba(45,38,56,0.08)] transition"
                    />
                </form>

                {/* 2. SLEEK FEATURED QUIZ CARD (Myths vs Facts) */}
                <Link
                    href="/learn/myths-facts"
                    className="flex items-center justify-between p-4 bg-gradient-to-br from-[#7C3AED] via-[#6D28D9] to-[#5B21B6] rounded-[24px] text-white shadow-[0_12px_28px_-10px_rgba(124,58,237,0.45)] group transition active:scale-[0.99]"
                >
                    <div className="space-y-1 min-w-0 pr-3">
                        <span className="inline-flex items-center space-x-1 text-[10px] font-medium text-purple-200">
                            <Sparkles className="w-3 h-3" />
                            <span>Interactive Quiz • {mythsCount} myths</span>
                        </span>
                        <h2 className="font-semibold text-[15px] leading-snug">
                            Busting Myths vs. Facts
                        </h2>
                        <p className="text-[11px] text-purple-100/85">
                            Test your knowledge &amp; unlock badges
                        </p>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center shrink-0 group-hover:bg-white/25 transition">
                        <ChevronRight className="w-4 h-4 text-white" />
                    </div>
                </Link>

                {/* 2.5 DEDICATED PARENT LEARNING CENTRE TRACK PILLS */}
                {parentPersona && (
                    <div className="bg-white/85 backdrop-blur-xl rounded-[22px] p-3.5 border border-white space-y-2">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#7C3AED] block">
                            {parentPersona === 'male_parent'
                                ? "Father's Learning Centre"
                                : "Mother's Learning, Hygiene & Disposal Centre"}
                        </span>
                        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                            <button
                                type="button"
                                onClick={() => handlePersonaClick(null)}
                                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                                    !selectedPersona
                                        ? 'bg-[#7C3AED] text-white'
                                        : 'bg-slate-100 text-[#5E546B] hover:bg-slate-200/70'
                                }`}
                            >
                                All Guides
                            </button>
                            {parentPersona === 'male_parent' ? (
                                <button
                                    type="button"
                                    onClick={() => handlePersonaClick('father_guardian')}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                                        selectedPersona === 'father_guardian'
                                            ? 'bg-[#7C3AED] text-white'
                                            : 'bg-purple-50 text-[#6D28D9]'
                                    }`}
                                >
                                    Father&apos;s Guides
                                </button>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => handlePersonaClick('mother_guardian')}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                                            selectedPersona === 'mother_guardian'
                                                ? 'bg-[#7C3AED] text-white'
                                                : 'bg-purple-50 text-[#6D28D9]'
                                        }`}
                                    >
                                        Mother&apos;s Coaching
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handlePersonaClick('hygiene_guide')}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                                            selectedPersona === 'hygiene_guide'
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-emerald-50 text-emerald-700'
                                        }`}
                                    >
                                        Hygiene Coaching
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handlePersonaClick('disposal_guide')}
                                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition ${
                                            selectedPersona === 'disposal_guide'
                                                ? 'bg-rose-600 text-white'
                                                : 'bg-rose-50 text-rose-700'
                                        }`}
                                    >
                                        Safe Disposal
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {/* 3. SUBTLE CATEGORY PILLS */}
                <div className="flex items-center space-x-1.5 overflow-x-auto hide-scrollbar py-0.5">
                    <button
                        type="button"
                        onClick={() => handleCategoryClick(null)}
                        className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition ${
                            !selectedCategory
                                ? 'bg-[#2D2638] text-white shadow-2xs'
                                : 'bg-white/70 text-[#6E637C] hover:bg-white border border-white/90'
                        }`}
                    >
                        All
                    </button>
                    {categories.map((cat) => {
                        const active = selectedCategory === cat.slug;
                        return (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleCategoryClick(cat.slug)}
                                className={`px-3.5 py-1.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition ${
                                    active
                                        ? 'bg-[#2D2638] text-white shadow-2xs'
                                        : 'bg-white/70 text-[#6E637C] hover:bg-white border border-white/90'
                                }`}
                            >
                                {cat.name}
                            </button>
                        );
                    })}
                </div>

                {/* 4. SUBTLE PROGRESS LINE & LESSON COUNT */}
                <div className="px-1 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#2D2638]">
                            Lessons
                        </span>
                        <span className="text-[#8A7F99] font-medium">
                            {completedCount}/{resources.length} completed
                        </span>
                    </div>
                    {resources.length > 0 && (
                        <div className="w-full h-1 bg-white/75 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-[#7C3AED] rounded-full transition-all duration-300"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    )}
                </div>

                {/* 5. LESSON CARDS (Video Thumbnail Cards & Read Cover Cards) */}
                {resources.length === 0 ? (
                    <div className="bg-white/80 backdrop-blur-xl rounded-[24px] p-8 border border-white text-center space-y-1.5">
                        <BookOpen className="w-6 h-6 text-[#9B90AB] mx-auto" />
                        <p className="text-xs font-semibold text-[#2D2638]">No lessons found</p>
                        <p className="text-[11px] text-[#8A7F99]">
                            Try clearing your search or switching topics.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-3.5">
                        {resources.map((res) => {
                            const progress = userProgress[res.id];
                            const isCompleted = Boolean(progress?.completed_at);
                            const pct = progress?.progress_percent || (isCompleted ? 100 : 0);
                            const translation = res.translations?.[0];
                            const title = translation?.translated_title || res.title;
                            const summary = translation?.translated_summary || res.summary;
                            const meta = FORMAT_META[res.format] || FORMAT_META.article;
                            const FormatIcon = meta.icon;
                            const isVideo = res.format === 'video' || Boolean(res.video_url);
                            const videoThumb = res.thumbnail_url || getYouTubeThumbnail(res.video_url);

                            if (isVideo) {
                                return (
                                    <Link
                                        key={res.id}
                                        href={`/learn/article/${res.slug}`}
                                        className="block bg-white/95 backdrop-blur-xl rounded-[24px] border border-purple-100/80 shadow-[0_8px_24px_-12px_rgba(45,38,56,0.12)] overflow-hidden hover:shadow-md transition group active:scale-[0.99]"
                                    >
                                        {/* Top: Full-width Video Thumbnail with Centered Play Button */}
                                        <div className="relative w-full aspect-video bg-gradient-to-br from-[#3B1764] via-[#5B21B6] to-[#7C3AED] overflow-hidden">
                                            {videoThumb ? (
                                                <img
                                                    src={videoThumb}
                                                    alt={title}
                                                    loading="lazy"
                                                    className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300"
                                                />
                                            ) : res.video_url ? (
                                                <video
                                                    src={res.video_url}
                                                    muted
                                                    playsInline
                                                    preload="metadata"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : null}

                                            <div className="absolute inset-0 bg-black/25 group-hover:bg-black/20 transition flex items-center justify-center">
                                                <div className="w-12 h-12 rounded-full bg-white/95 text-[#7C3AED] shadow-lg flex items-center justify-center group-hover:scale-105 transition">
                                                    <Play className="w-5 h-5 fill-current ml-0.5" />
                                                </div>
                                            </div>

                                            <span className="absolute bottom-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-xs text-white text-[10px] font-bold">
                                                {res.read_time_minutes || 4} min
                                            </span>

                                            {isCompleted && (
                                                <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/95 text-white text-[10px] font-bold shadow-xs">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    <span>Done</span>
                                                </span>
                                            )}
                                        </div>

                                        {/* Bottom: Topic + Headline + Brief */}
                                        <div className="p-3.5 space-y-1">
                                            <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                                <span className="font-bold uppercase tracking-wider text-[#7C3AED] truncate">
                                                    {res.category?.name || 'Video Course'}
                                                </span>
                                                <span className="text-[#8A7F99] font-medium shrink-0">Video</span>
                                            </div>

                                            <h3 className="font-bold text-[14.5px] text-[#1E1433] group-hover:text-[#7C3AED] transition leading-snug line-clamp-2">
                                                {title}
                                            </h3>

                                            {summary && (
                                                <p className="text-[12px] text-[#6E637C] line-clamp-2 leading-relaxed">
                                                    {summary}
                                                </p>
                                            )}

                                            {pct > 0 && (
                                                <div className="pt-1.5 flex items-center space-x-2">
                                                    <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${
                                                                isCompleted ? 'bg-emerald-500' : 'bg-[#7C3AED]'
                                                            }`}
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[10px] text-[#8A7F99] font-medium">
                                                        {isCompleted ? 'Done' : `${pct}%`}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </Link>
                                );
                            }

                            /* Read / Guide / Quiz Card: Left Cover (Picture or Icon) + Right Topic, Headline & Brief */
                            return (
                                <Link
                                    key={res.id}
                                    href={`/learn/article/${res.slug}`}
                                    className="flex items-stretch gap-3.5 p-3.5 bg-white/95 backdrop-blur-xl rounded-[24px] border border-purple-100/80 shadow-[0_8px_24px_-12px_rgba(45,38,56,0.10)] hover:bg-white hover:shadow-md transition group active:scale-[0.99]"
                                >
                                    {/* Left Cover Box (Picture Cover or Icon Cover) */}
                                    <div
                                        className={`w-[78px] min-h-[88px] rounded-2xl overflow-hidden shrink-0 flex flex-col items-center justify-center gap-1 ${
                                            res.thumbnail_url ? 'bg-slate-100' : meta.coverBg
                                        }`}
                                    >
                                        {res.thumbnail_url ? (
                                            <img
                                                src={res.thumbnail_url}
                                                alt={title}
                                                loading="lazy"
                                                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                            />
                                        ) : (
                                            <>
                                                <FormatIcon className="w-6 h-6" strokeWidth={2} />
                                                <span className="text-[9.5px] font-bold uppercase tracking-wider opacity-85">
                                                    {meta.label}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    {/* Right Content: Topic, Headline & Brief */}
                                    <div className="flex-1 min-w-0 flex flex-col justify-center space-y-1">
                                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                            <span className="font-bold uppercase tracking-wider text-[#7C3AED] truncate">
                                                {res.category?.name || 'Guide'}
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0 text-[#8A7F99] font-medium">
                                                <span>{res.read_time_minutes || 4} min</span>
                                                {isCompleted && (
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                                )}
                                            </div>
                                        </div>

                                        <h3 className="font-bold text-[14px] text-[#1E1433] group-hover:text-[#7C3AED] transition leading-snug line-clamp-2">
                                            {title}
                                        </h3>

                                        {summary && (
                                            <p className="text-[11.5px] text-[#6E637C] line-clamp-2 leading-relaxed">
                                                {summary}
                                            </p>
                                        )}

                                        {pct > 0 && (
                                            <div className="pt-1 flex items-center space-x-2">
                                                <div className="flex-1 h-1 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full ${
                                                            isCompleted ? 'bg-emerald-500' : 'bg-[#7C3AED]'
                                                        }`}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] text-[#8A7F99] font-medium">
                                                    {isCompleted ? 'Done' : `${pct}%`}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
