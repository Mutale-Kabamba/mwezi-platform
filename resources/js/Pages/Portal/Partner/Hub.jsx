import React, { useState, useRef, useEffect } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import {
    Building2,
    FileText,
    Download,
    CheckCircle2,
    ChevronDown,
    Save,
    MessageSquare,
} from 'lucide-react';

export default function PartnerHub({ hub = null, mous = [], communications = [] }) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('details');
    const [openExportMenu, setOpenExportMenu] = useState(null);
    const menuRef = useRef(null);

    useEffect(() => {
        const onClickOutside = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) {
                setOpenExportMenu(null);
            }
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

    const hubForm = useForm({
        organization_name: hub?.organization_name || '',
        hub_type: hub?.hub_type || 'school',
        province: hub?.province || 'Lusaka',
        district: hub?.district || '',
        address: hub?.address || '',
        contact_phone: hub?.contact_phone || '',
        operating_hours: hub?.operating_hours || 'Mon - Fri: 08:00 - 16:00',
    });

    const handleSaveHub = (e) => {
        e.preventDefault();
        if (hub) {
            hubForm.patch(route('portal.partner.hub.update', hub.id), { preserveScroll: true });
        } else {
            hubForm.post(route('portal.partner.hub.store'), { preserveScroll: true });
        }
    };

    const exports = [
        { type: 'fulfillments', title: 'Supply Fulfillments Report', desc: 'All girl supply requests processed by this hub' },
        { type: 'dropoffs', title: 'Donor Material Drop-Offs', desc: 'Confirmed & awaiting physical donations at this hub' },
    ];

    return (
        <MobileAppLayout
            title="Hub & MOUs"
            subtitle={hub?.organization_name || 'Organization Settings'}
        >
            <Head title="Hub Details, MOUs & Exports - Mwezi" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 3-Tab Switcher */}
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/80 rounded-2xl">
                    {[
                        { id: 'details', label: 'Details', icon: Building2 },
                        { id: 'mous', label: 'MOUs', icon: FileText },
                        { id: 'exports', label: 'Export', icon: Download },
                    ].map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition ${
                                    active ? 'bg-[#7C3AED] text-white shadow-xs' : 'text-[#5E546B]'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: HUB DETAILS */}
                {activeTab === 'details' && (
                    <form onSubmit={handleSaveHub} className="bg-white/85 rounded-[24px] p-5 space-y-3.5">
                        <div>
                            <label className="block text-xs font-bold text-[#4A4158] mb-1">Organization Name</label>
                            <input
                                type="text"
                                required
                                value={hubForm.data.organization_name}
                                onChange={(e) => hubForm.setData('organization_name', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1">Organization Type</label>
                                <select
                                    value={hubForm.data.hub_type}
                                    onChange={(e) => hubForm.setData('hub_type', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                                >
                                    <option value="school">School</option>
                                    <option value="ngo">NGO</option>
                                    <option value="youth_center">Youth Center</option>
                                    <option value="safe_space">Safe Space</option>
                                    <option value="clinic">Clinic</option>
                                    <option value="pharmacy">Pharmacy</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1">Province</label>
                                <input
                                    type="text"
                                    required
                                    value={hubForm.data.province}
                                    onChange={(e) => hubForm.setData('province', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#4A4158] mb-1">District / Town</label>
                            <input
                                type="text"
                                required
                                value={hubForm.data.district}
                                onChange={(e) => hubForm.setData('district', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-[#4A4158] mb-1">Physical Address</label>
                            <input
                                type="text"
                                required
                                value={hubForm.data.address}
                                onChange={(e) => hubForm.setData('address', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                            />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1">Coordinator Phone</label>
                                <input
                                    type="tel"
                                    value={hubForm.data.contact_phone}
                                    onChange={(e) => hubForm.setData('contact_phone', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-[#4A4158] mb-1">Operating Hours</label>
                                <input
                                    type="text"
                                    value={hubForm.data.operating_hours}
                                    onChange={(e) => hubForm.setData('operating_hours', e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 text-xs bg-white"
                                />
                            </div>
                        </div>
                        <button
                            type="submit"
                            disabled={hubForm.processing}
                            className="w-full py-3.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                        >
                            <Save className="w-4 h-4" />
                            <span>{hubForm.processing ? 'Saving...' : hub ? 'Save Hub Details' : 'Register Hub'}</span>
                        </button>
                    </form>
                )}

                {/* TAB 2: MOUS & ADMIN COMMS */}
                {activeTab === 'mous' && (
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] px-1">
                                Signed MOUs ({mous.length})
                            </h3>
                            {mous.length === 0 ? (
                                <div className="bg-white/85 rounded-3xl p-5 text-center text-xs text-[#7A6F8A]">
                                    No MOUs uploaded for this organization yet.
                                </div>
                            ) : (
                                mous.map((mou) => (
                                    <div key={mou.id} className="bg-white/85 rounded-[22px] p-4 space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-xs font-bold text-[#2D2638] truncate">{mou.title}</p>
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 shrink-0">
                                                {mou.status}
                                            </span>
                                        </div>
                                        {mou.document_path && (
                                            <a
                                                href={`/storage/${mou.document_path}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7C3AED]"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>{mou.document_name || 'Download MOU'}</span>
                                            </a>
                                        )}
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="space-y-2">
                            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED] px-1">
                                Admin Communication Log ({communications.length})
                            </h3>
                            {communications.length === 0 ? (
                                <div className="bg-white/85 rounded-3xl p-5 text-center text-xs text-[#7A6F8A]">
                                    No communication logs recorded yet.
                                </div>
                            ) : (
                                communications.map((c) => (
                                    <div key={c.id} className="bg-white/85 rounded-[22px] p-4 space-y-1">
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#7C3AED]">
                                            <MessageSquare className="w-3 h-3" />
                                            <span>{c.channel}</span>
                                        </div>
                                        <p className="text-xs font-bold text-[#2D2638]">{c.subject}</p>
                                        {c.notes && <p className="text-[11px] text-[#6E637C]">{c.notes}</p>}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 3: HUB EXPORTS (Minimal Export Popover: PDF, CSV, XLSX) */}
                {activeTab === 'exports' && (
                    <div className="space-y-3" ref={menuRef}>
                        {exports.map((rep) => {
                            const isOpen = openExportMenu === rep.type;
                            return (
                                <div
                                    key={rep.type}
                                    className={`bg-white/85 rounded-[22px] p-4 flex items-center justify-between gap-3 relative ${isOpen ? 'z-30' : 'z-10'}`}
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#2D2638] truncate">{rep.title}</p>
                                        <p className="text-[10.5px] text-[#7A6F8A] mt-0.5">{rep.desc}</p>
                                    </div>
                                    <div className="relative shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => setOpenExportMenu(isOpen ? null : rep.type)}
                                            className={`inline-flex items-center gap-1 px-3 py-2 rounded-full text-[11px] font-bold transition ${
                                                isOpen ? 'bg-[#7C3AED] text-white' : 'bg-purple-50 text-[#7C3AED]'
                                            }`}
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Export</span>
                                            <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                        </button>
                                        {isOpen && (
                                            <div className="absolute right-0 mt-1.5 w-28 rounded-2xl bg-white border border-purple-100 shadow-xl py-1.5 z-40">
                                                {['pdf', 'csv', 'xlsx'].map((fmt) => (
                                                    <a
                                                        key={fmt}
                                                        href={`${route('portal.partner.reports.export', rep.type)}?format=${fmt}`}
                                                        onClick={() => setOpenExportMenu(null)}
                                                        className="flex items-center justify-between px-3.5 py-2 text-xs font-bold text-[#2D2638] hover:bg-purple-50 hover:text-[#7C3AED] uppercase"
                                                    >
                                                        <span>{fmt}</span>
                                                        <Download className="w-3 h-3 opacity-60" />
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
            </div>
        </MobileAppLayout>
    );
}
