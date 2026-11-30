import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import EStudioPanel from '@/Components/EStudioPanel';
import {
    Sparkles,
    Brain,
    Plus,
    Trash2,
    CheckCircle2,
} from 'lucide-react';

export default function ReviewerEStudio({
    categories = [],
    lessonsCount = 0,
    mythsCount = 0,
    chunks = [],
    canCreateCourses = true,
    canManageLuna = true,
    canAutoApprove = false,
    estudioSummary = null,
}) {
    const { flash } = usePage().props;
    const [activeSection, setActiveSection] = useState(canCreateCourses ? 'studio' : 'luna');

    const chunkForm = useForm({
        topic: '',
        chunk_text: '',
        locale: 'en',
        source_citation: 'WHO / Zambia MoH Guidelines',
    });

    const handleAddChunk = (e) => {
        e.preventDefault();
        chunkForm.post(route('portal.reviewer.chunks.store'), {
            preserveScroll: true,
            onSuccess: () => chunkForm.reset('topic', 'chunk_text'),
        });
    };

    return (
        <MobileAppLayout title="Clinical E-Studio" subtitle="Courses, Myths & Luna AI Knowledge">
            <Head title="Clinical E-Studio - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {canCreateCourses && canManageLuna && (
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-white/80 rounded-2xl">
                        <button
                            type="button"
                            onClick={() => setActiveSection('studio')}
                            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                                activeSection === 'studio' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                            }`}
                        >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>E-Studio</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('luna')}
                            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                                activeSection === 'luna' ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                            }`}
                        >
                            <Brain className="w-3.5 h-3.5" />
                            <span>Luna Knowledge ({chunks.length})</span>
                        </button>
                    </div>
                )}

                {activeSection === 'studio' && canCreateCourses ? (
                    <EStudioPanel
                        categories={categories}
                        lessonsCount={lessonsCount}
                        mythsCount={mythsCount}
                        estudioSummary={estudioSummary}
                        createRoute="portal.reviewer.estudio.create"
                        smartUploadRoute="portal.reviewer.estudio.smart-upload"
                        templateRoute="educator.estudio.template"
                        canFeature={false}
                        submitVerb={canAutoApprove ? 'Publish' : 'Submit for Review'}
                    />
                ) : (
                    <div className="space-y-4">
                        <form onSubmit={handleAddChunk} className="bg-white/85 rounded-[24px] p-5 space-y-3.5">
                            <div>
                                <h3 className="text-sm font-extrabold text-[#2D2638]">Add Verified Luna AI Clinical Fact</h3>
                                <p className="text-xs text-[#7A6F8A] mt-0.5">
                                    Grounds Luna AI responses with HPCZ-verified guidance.
                                </p>
                            </div>
                            <input
                                type="text"
                                required
                                value={chunkForm.data.topic}
                                onChange={(e) => chunkForm.setData('topic', e.target.value)}
                                placeholder="Clinical Topic (e.g. Heavy Menstrual Bleeding Red Flags)"
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                            <textarea
                                required
                                rows={4}
                                value={chunkForm.data.chunk_text}
                                onChange={(e) => chunkForm.setData('chunk_text', e.target.value)}
                                placeholder="Verified clinical knowledge text..."
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                            <input
                                type="text"
                                value={chunkForm.data.source_citation}
                                onChange={(e) => chunkForm.setData('source_citation', e.target.value)}
                                placeholder="Citation (e.g. Zambia MoH / WHO)"
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                            <button
                                type="submit"
                                disabled={chunkForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{chunkForm.processing ? 'Saving...' : 'Add Knowledge Chunk'}</span>
                            </button>
                        </form>

                        <div className="space-y-2.5">
                            {chunks.map((chunk) => (
                                <div key={chunk.id} className="bg-white/85 rounded-[22px] p-4 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-xs font-bold text-[#2D2638]">{chunk.topic}</p>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('portal.reviewer.chunks.destroy', chunk.id), { preserveScroll: true })}
                                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-[#5E546B] leading-relaxed">{chunk.chunk_text}</p>
                                    {chunk.source_citation && (
                                        <p className="text-[10px] font-semibold text-[#7C3AED]">{chunk.source_citation}</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
