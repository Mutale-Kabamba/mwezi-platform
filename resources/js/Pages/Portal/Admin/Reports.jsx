import React, { useState, useEffect, useRef } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    FileBarChart2,
    Scale,
    FolderOpen,
    Download,
    Plus,
    Trash2,
    CheckCircle2,
    ChevronDown,
} from 'lucide-react';

export default function AdminReports({
    summary = {},
    houseRules = [],
    documents = [],
    systemLogs = [],
    smsLogs = [],
    impactLogs = [],
    pushStats = {},
    logFilter = 'all',
}) {
    const { flash, url } = usePage();
    const initialTab = String(url || '').startsWith('/portal/admin/logs') ? 'logs' : 'reports';
    const [activeTab, setActiveTab] = useState(initialTab);
    const [selectedLogLevel, setSelectedLogLevel] = useState(logFilter || 'all');
    const [ruleCategoryFilter, setRuleCategoryFilter] = useState('all');
    const [showRuleModal, setShowRuleModal] = useState(false);
    const [showDocModal, setShowDocModal] = useState(false);
    const [openExportMenu, setOpenExportMenu] = useState(null);
    const exportMenuRef = useRef(null);

    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
                setOpenExportMenu(null);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, []);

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

                {/* 4-Tab Switcher */}
                <div className="grid grid-cols-4 gap-1 p-1 bg-white rounded-2xl border border-slate-200 shadow-xs">
                    {[
                        { id: 'reports', label: 'Reports', icon: FileBarChart2 },
                        { id: 'rules', label: 'Rules', icon: Scale },
                        { id: 'docs', label: 'Docs', icon: FolderOpen },
                        { id: 'logs', label: 'Logs', icon: FileBarChart2 },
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
                    <div className="space-y-3" ref={exportMenuRef}>
                        <div className="bg-white/85 backdrop-blur-xl rounded-[24px] p-4 border border-white shadow-2xs">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED]">Generate Reports</span>
                            <p className="text-[11px] text-[#6E637C] mt-0.5">
                                Anonymized M&amp;E and operational exports in PDF, CSV, or XLSX.
                            </p>
                        </div>

                        {reportExports.map((rep) => {
                            const isOpen = openExportMenu === rep.type;
                            return (
                                <div
                                    key={rep.type}
                                    className={`bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs flex items-center justify-between gap-3 relative ${
                                        isOpen ? 'z-30' : 'z-10'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#2D2638] leading-snug">{rep.title}</p>
                                        <p className="text-[10.5px] text-[#7A6F8A] mt-0.5">{rep.desc}</p>
                                    </div>

                                    <div className="relative shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setOpenExportMenu(isOpen ? null : rep.type)}
                                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition shadow-xs active:scale-95 ${
                                                isOpen
                                                    ? 'bg-[#5B21B6] text-white ring-2 ring-purple-300'
                                                    : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                                            }`}
                                        >
                                            <Download className="w-3.5 h-3.5" strokeWidth={2.3} />
                                            <span>Export</span>
                                            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                        </button>

                                        {isOpen && (
                                            <div className="absolute right-0 mt-1.5 w-32 rounded-2xl bg-white border border-purple-200 shadow-xl py-1.5 z-40">
                                                {[
                                                    { id: 'pdf', label: 'PDF' },
                                                    { id: 'csv', label: 'CSV' },
                                                    { id: 'xlsx', label: 'XLSX' },
                                                ].map((opt) => (
                                                    <a
                                                        key={opt.id}
                                                        href={`${route('portal.admin.reports.export', rep.type)}?format=${opt.id}`}
                                                        onClick={() => setOpenExportMenu(null)}
                                                        className="flex items-center justify-between px-3.5 py-2 text-xs font-bold text-[#2D2638] hover:bg-purple-50 hover:text-[#7C3AED] transition"
                                                    >
                                                        <span>{opt.label}</span>
                                                        <Download className="w-3.5 h-3.5 text-[#7C3AED]" />
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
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
                                            <p className="text-xs font-bold text-[#2D2638] leading-snug break-words">{doc.title}</p>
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

                {/* TAB 4: SYSTEM, SMS & AUDIT LOGS */}
                {activeTab === 'logs' && (
                    <div className="space-y-3">
                        <div className="bg-white rounded-[20px] p-4 border border-slate-200 shadow-xs space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#6D28D9]">
                                        System &amp; Dispatch Logs
                                    </span>
                                    <p className="text-[11px] text-slate-500">
                                        {pushStats.active_subscriptions || 0} active push devices ·{' '}
                                        {Math.round(((pushStats.log_file_bytes || 0) / 1024) * 10) / 10} KB log file
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <a
                                        href={route('portal.admin.logs.download')}
                                        className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10.5px] font-bold inline-flex items-center gap-1"
                                    >
                                        <Download className="w-3 h-3" />
                                        <span>Log</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => router.post(route('portal.admin.logs.clear'), {}, { preserveScroll: true })}
                                        className="px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10.5px] font-bold"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {['all', 'ERROR', 'WARNING', 'INFO'].map((lvl) => (
                                    <button
                                        key={lvl}
                                        type="button"
                                        onClick={() => setSelectedLogLevel(lvl)}
                                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${
                                            selectedLogLevel === lvl
                                                ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                                                : 'bg-slate-50 text-slate-600 border-slate-200'
                                        }`}
                                    >
                                        {lvl === 'all' ? 'All Levels' : lvl}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white rounded-[20px] p-4 border border-slate-200 shadow-xs space-y-2">
                            <h3 className="text-xs font-bold text-slate-900">Application Log (laravel.log)</h3>
                            {(() => {
                                const visibleLogs = selectedLogLevel === 'all'
                                    ? systemLogs
                                    : systemLogs.filter((l) => l.level === selectedLogLevel);
                                if (visibleLogs.length === 0) {
                                    return <p className="text-xs text-slate-500 py-3">No log entries recorded for this filter.</p>;
                                }
                                return (
                                    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                                        {visibleLogs.map((entry, idx) => (
                                            <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-0.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                                        entry.level === 'ERROR'
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : entry.level === 'WARNING'
                                                                ? 'bg-amber-100 text-amber-800'
                                                                : 'bg-slate-200 text-slate-700'
                                                    }`}>
                                                        {entry.level}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-mono">{entry.timestamp}</span>
                                                </div>
                                                <p className="text-slate-700 break-words font-mono text-[10.5px] leading-snug">
                                                    {entry.message}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="bg-white rounded-[20px] p-4 border border-slate-200 shadow-xs space-y-2">
                            <h3 className="text-xs font-bold text-slate-900">Recent M&amp;E Audit Events ({impactLogs.length})</h3>
                            {impactLogs.length === 0 ? (
                                <p className="text-xs text-slate-500">No impact telemetry events yet.</p>
                            ) : (
                                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                    {impactLogs.slice(0, 20).map((ev) => (
                                        <div key={ev.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px]">
                                            <span className="font-semibold text-slate-800 break-words">{ev.event_type}</span>
                                            <span className="text-[10px] text-slate-500 shrink-0">{ev.province || 'Zambia'}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-[20px] p-4 border border-slate-200 shadow-xs space-y-2">
                            <h3 className="text-xs font-bold text-slate-900">SMS Dispatch Log ({smsLogs.length})</h3>
                            {smsLogs.length === 0 ? (
                                <p className="text-xs text-slate-500">No SMS alerts dispatched yet.</p>
                            ) : (
                                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                    {smsLogs.slice(0, 20).map((s) => (
                                        <div key={s.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px]">
                                            <span className="font-semibold text-slate-800 break-all">{s.phone || s.recipient_phone || 'SMS'}</span>
                                            <span className="text-[10px] font-bold text-emerald-700 shrink-0">{s.status || 'sent'}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* MODAL: ADD HOUSE RULE */}
            <AppModal
                open={showRuleModal}
                onClose={() => setShowRuleModal(false)}
                title="Add House Rule"
            >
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
            </AppModal>

            {/* MODAL: UPLOAD DOCUMENT */}
            <AppModal
                open={showDocModal}
                onClose={() => setShowDocModal(false)}
                title="Upload Documentation"
            >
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
            </AppModal>
        </MobileAppLayout>
    );
}
