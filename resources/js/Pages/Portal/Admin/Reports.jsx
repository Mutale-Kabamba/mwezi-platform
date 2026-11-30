import React, { useState } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    FileBarChart2,
    Scale,
    FolderOpen,
    Download,
    Plus,
    Trash2,
    CheckCircle2,
    X,
} from 'lucide-react';

export default function AdminReports({ summary = {}, houseRules = [], documents = [] }) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('reports');
    const [ruleCategoryFilter, setRuleCategoryFilter] = useState('all');
    const [showRuleModal, setShowRuleModal] = useState(false);
    const [showDocModal, setShowDocModal] = useState(false);

    const ruleForm = useForm({
        category: 'app',
        title: '',
        body: '',
        is_active: true,
    });

    const docForm = useForm({
        title: '',
        category: 'sop',
        description: '',
        file: null,
    });

    const handleStoreRule = (e) => {
        e.preventDefault();
        ruleForm.post(route('portal.admin.rules.store'), {
            preserveScroll: true,
            onSuccess: () => {
                ruleForm.reset('title', 'body');
                setShowRuleModal(false);
            },
        });
    };

    const handleToggleRule = (rule) => {
        router.patch(
            route('portal.admin.rules.update', rule.id),
            { is_active: !rule.is_active },
            { preserveScroll: true }
        );
    };

    const handleStoreDoc = (e) => {
        e.preventDefault();
        docForm.post(route('portal.admin.documents.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                docForm.reset();
                setShowDocModal(false);
            },
        });
    };

    const filteredRules = ruleCategoryFilter === 'all'
        ? houseRules
        : houseRules.filter((r) => r.category === ruleCategoryFilter);

    const reportExports = [
        { type: 'users', title: 'Users & Roles Report', desc: `${summary.total_users || 0} accounts · ${summary.primary_girls || 0} girls/women · ${summary.health_reviewers || 0} clinicians` },
        { type: 'donations', title: 'Donations & Resources Report', desc: `K${Number(summary.donations_total_zmw || 0).toLocaleString()} raised · ${summary.donations_count || 0} total entries` },
        { type: 'hubs', title: 'Support Organizations & Stock', desc: `${summary.verified_orgs || 0} verified of ${summary.support_orgs || 0} organizations` },
        { type: 'learning', title: 'Learning Content & Completions', desc: `${summary.approved_courses || 0} approved courses · ${summary.course_completions || 0} completions` },
        { type: 'tickets', title: 'Report Desk & Support Tickets', desc: `${summary.open_tickets || 0} open safeguarding/support cases` },
    ];

    return (
        <MobileAppLayout title="Reports & Rules" subtitle="M&E Exports, House Rules & Docs">
            <Head title="Reports, House Rules & Documentation - Mwezi" />

            <div className="space-y-4">
                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 3-Tab Switcher */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/80 backdrop-blur-xl rounded-2xl border border-white shadow-2xs">
                    {[
                        { id: 'reports', label: 'Reports', icon: FileBarChart2 },
                        { id: 'rules', label: 'House Rules', icon: Scale },
                        { id: 'docs', label: 'Docs', icon: FolderOpen },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center space-x-1 transition ${
                                    active ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: GENERATE REPORTS */}
                {activeTab === 'reports' && (
                    <div className="space-y-3">
                        <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED]">Generate CSV Reports</span>
                            <p className="text-[11px] text-[#6E637C] mt-0.5">
                                Anonymized M&amp;E and operational exports ready for donors, MoH, and partners.
                            </p>
                        </div>

                        {reportExports.map((rep) => (
                            <div key={rep.type} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#2D2638] truncate">{rep.title}</p>
                                    <p className="text-[10.5px] text-[#7A6F8A] mt-0.5">{rep.desc}</p>
                                </div>
                                <a
                                    href={route('portal.admin.reports.export', rep.type)}
                                    className="inline-flex items-center space-x-1 px-3 py-2 rounded-full bg-purple-50 hover:bg-[#7C3AED] text-[#7C3AED] hover:text-white text-[11px] font-bold shrink-0 transition"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>CSV</span>
                                </a>
                            </div>
                        ))}
                    </div>
                )}

                {/* TAB 2: MANAGING HOUSE RULES (App, Community, Distribution, Report Desk) */}
                {activeTab === 'rules' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowRuleModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Add House Rule</span>
                        </button>

                        <div className="flex flex-wrap gap-1.5">
                            {[
                                { id: 'all', label: 'All' },
                                { id: 'app', label: 'App' },
                                { id: 'community', label: 'Community' },
                                { id: 'distribution', label: 'Distribution' },
                                { id: 'report_desk', label: 'Report Desk' },
                            ].map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setRuleCategoryFilter(cat.id)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                                        ruleCategoryFilter === cat.id
                                            ? 'bg-[#2D2638] text-white'
                                            : 'bg-white/80 text-[#5E546B] border border-white'
                                    }`}
                                >
                                    {cat.label}
                                </button>
                            ))}
                        </div>

                        {filteredRules.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No house rules added in this category yet.
                            </div>
                        ) : (
                            filteredRules.map((rule) => (
                                <div key={rule.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase text-[#7C3AED]">
                                                {rule.category.replace('_', ' ')}
                                            </span>
                                            <p className="text-xs font-bold text-[#2D2638]">{rule.title}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleRule(rule)}
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                rule.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'
                                            }`}
                                        >
                                            {rule.is_active ? 'Active' : 'Inactive'}
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-[#5E546B] leading-relaxed">{rule.body}</p>
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('portal.admin.rules.destroy', rule.id), { preserveScroll: true })}
                                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}

                {/* TAB 3: DOCUMENTATION */}
                {activeTab === 'docs' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowDocModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Upload Documentation</span>
                        </button>

                        {documents.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No governance or operational documents uploaded yet.
                            </div>
                        ) : (
                            documents.map((doc) => (
                                <div key={doc.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase text-[#7C3AED]">{doc.category}</span>
                                            <p className="text-xs font-bold text-[#2D2638] truncate">{doc.title}</p>
                                            {doc.description && <p className="text-[11px] text-[#6E637C] mt-0.5">{doc.description}</p>}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('portal.admin.documents.destroy', doc.id), { preserveScroll: true })}
                                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                    {doc.file_path && (
                                        <a
                                            href={`/storage/${doc.file_path}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#7C3AED]"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>{doc.file_name || 'Download Document'}</span>
                                        </a>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>

            {/* MODAL: ADD HOUSE RULE */}
            {showRuleModal && (
                <div className="fixed inset-0 z-50 bg-[#2D2638]/40 backdrop-blur-xs flex items-end xl:items-center justify-center p-3">
                    <div className="w-full max-w-md bg-white rounded-[28px] p-5 shadow-2xl space-y-3.5">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-[#2D2638]">Add House Rule</h3>
                            <button type="button" onClick={() => setShowRuleModal(false)} className="p-1 text-slate-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleStoreRule} className="space-y-3">
                            <select
                                value={ruleForm.data.category}
                                onChange={(e) => ruleForm.setData('category', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="app">App Rules</option>
                                <option value="community">Community Rules</option>
                                <option value="distribution">Distribution Rules</option>
                                <option value="report_desk">Report Desk / Safeguarding</option>
                            </select>
                            <input
                                type="text"
                                required
                                value={ruleForm.data.title}
                                onChange={(e) => ruleForm.setData('title', e.target.value)}
                                placeholder="Rule title"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <textarea
                                required
                                rows={4}
                                value={ruleForm.data.body}
                                onChange={(e) => ruleForm.setData('body', e.target.value)}
                                placeholder="Detailed policy / guideline..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <button
                                type="submit"
                                disabled={ruleForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                            >
                                {ruleForm.processing ? 'Saving...' : 'Save House Rule'}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: UPLOAD DOCUMENT */}
            {showDocModal && (
                <div className="fixed inset-0 z-50 bg-[#2D2638]/40 backdrop-blur-xs flex items-end xl:items-center justify-center p-3">
                    <div className="w-full max-w-md bg-white rounded-[28px] p-5 shadow-2xl space-y-3.5">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-[#2D2638]">Upload Documentation</h3>
                            <button type="button" onClick={() => setShowDocModal(false)} className="p-1 text-slate-400">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleStoreDoc} className="space-y-3">
                            <input
                                type="text"
                                required
                                value={docForm.data.title}
                                onChange={(e) => docForm.setData('title', e.target.value)}
                                placeholder="Document title (e.g. Safeguarding SOP 2026)"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <select
                                value={docForm.data.category}
                                onChange={(e) => docForm.setData('category', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="sop">SOP / Operations</option>
                                <option value="safeguarding">Safeguarding Policy</option>
                                <option value="partnership">Partnership Guidelines</option>
                                <option value="legal">Legal / Compliance</option>
                                <option value="other">Other</option>
                            </select>
                            <textarea
                                rows={2}
                                value={docForm.data.description}
                                onChange={(e) => docForm.setData('description', e.target.value)}
                                placeholder="Short description..."
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                            />
                            <input
                                type="file"
                                required
                                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"
                                onChange={(e) => docForm.setData('file', e.target.files?.[0] || null)}
                                className="w-full text-xs"
                            />
                            <button
                                type="submit"
                                disabled={docForm.processing}
                                className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                            >
                                {docForm.processing ? 'Uploading...' : 'Upload Document'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </MobileAppLayout>
    );
}
