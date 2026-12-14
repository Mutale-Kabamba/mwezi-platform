import React, { useState } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    Building2,
    FileSignature,
    MessageSquare,
    MapPin,
    Phone,
    Mail,
    Plus,
    Trash2,
    Download,
    CheckCircle2,
    X,
    UserRound,
} from 'lucide-react';

export default function AdminPartners({ hubs = [], mous = [], communications = [], sponsors = [] }) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState('orgs');
    const [showMouModal, setShowMouModal] = useState(false);
    const [showCommModal, setShowCommModal] = useState(false);
    const [deletingHub, setDeletingHub] = useState(null);
    const [deleteManagerToo, setDeleteManagerToo] = useState(false);
    const [deletingBusy, setDeletingBusy] = useState(false);

    const mouForm = useForm({
        hub_id: hubs[0]?.id || '',
        title: '',
        status: 'active',
        signed_at: '',
        expires_at: '',
        notes: '',
        document: null,
    });

    const commForm = useForm({
        hub_id: hubs[0]?.id || '',
        channel: 'whatsapp',
        subject: '',
        notes: '',
    });

    const handleHubStatus = (hubId, verification_status) => {
        router.patch(route('portal.admin.hubs.status', hubId), { verification_status }, { preserveScroll: true });
    };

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

    const handleSponsorListing = (donationId, listed) => {
        router.patch(route('portal.admin.sponsors.listing', donationId), { listed }, { preserveScroll: true });
    };

    const handleStoreMou = (e) => {
        e.preventDefault();
        mouForm.post(route('portal.admin.mous.store'), {
            forceFormData: Boolean(mouForm.data.document),
            preserveScroll: true,
            onSuccess: () => {
                mouForm.reset();
                setShowMouModal(false);
            },
        });
    };

    const handleStoreComm = (e) => {
        e.preventDefault();
        commForm.post(route('portal.admin.communications.store'), {
            preserveScroll: true,
            onSuccess: () => {
                commForm.reset();
                setShowCommModal(false);
            },
        });
    };

    return (
        <MobileAppLayout title="Partners" subtitle="Support Orgs, MOUs & Communication">
            <Head title="Partnership Management - Mwezi" />

            <div className="space-y-4">
                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 3-Tab Switcher */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-white/80 backdrop-blur-xl rounded-2xl border border-white shadow-2xs">
                    {[
                        { id: 'orgs', label: `Orgs (${hubs.length})`, icon: Building2 },
                        { id: 'individuals', label: `Individuals (${sponsors.length})`, icon: UserRound },
                        { id: 'mous', label: `MOUs (${mous.length})`, icon: FileSignature },
                        { id: 'comms', label: `Comms (${communications.length})`, icon: MessageSquare },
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

                {/* TAB 1: SUPPORT ORGANIZATIONS */}
                {activeTab === 'orgs' && (
                    <div className="space-y-2.5">
                        {hubs.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No support organizations registered yet.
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

                                    {/* Quick Coordinator Contact & Maps */}
                                    <div className="flex flex-wrap gap-1.5">
                                        {hub.contact_phone && (
                                            <a
                                                href={`https://wa.me/${hub.contact_phone.replace(/\D/g, '')}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-semibold"
                                            >
                                                <Phone className="w-3 h-3" />
                                                <span>WhatsApp</span>
                                            </a>
                                        )}
                                        {(hub.coordinator_email || hub.manager?.email) && (
                                            <a
                                                href={`mailto:${hub.coordinator_email || hub.manager?.email}`}
                                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-purple-50 text-[#7C3AED] text-[10.5px] font-semibold"
                                            >
                                                <Mail className="w-3 h-3" />
                                                <span>Email</span>
                                            </a>
                                        )}
                                        {hub.google_maps_url && (
                                            <a
                                                href={hub.google_maps_url.startsWith('http') ? hub.google_maps_url : `https://maps.google.com/?q=${encodeURIComponent(hub.google_maps_url)}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-slate-100 text-[#5E546B] text-[10.5px] font-semibold"
                                            >
                                                <MapPin className="w-3 h-3" />
                                                <span>Maps</span>
                                            </a>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        {hub.verification_status !== 'verified' && (
                                            <button
                                                type="button"
                                                onClick={() => handleHubStatus(hub.id, 'verified')}
                                                className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 text-white text-[11px] font-bold"
                                            >
                                                Approve Partner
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

                {/* TAB: INDIVIDUAL SPONSORS (approve for the public Verified Partners list) */}
                {activeTab === 'individuals' && (
                    <div className="space-y-2.5">
                        <p className="px-1 text-[11px] text-[#7A6F8A]">
                            Named sponsors with completed donations. Only approved individuals appear on Support → Verified Partners.
                        </p>
                        {sponsors.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No named sponsors yet.
                            </div>
                        ) : (
                            sponsors.map((sponsor) => {
                                const isListed = Boolean(sponsor.listed_as_partner_at);
                                return (
                                    <div key={sponsor.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-[#2D2638] leading-snug break-words">{sponsor.donor_name}</p>
                                            <p className="text-[11px] text-[#7A6F8A]">
                                                {Number(sponsor.amount_zmw) > 0 ? `Latest gift ZMW ${Number(sponsor.amount_zmw).toLocaleString()} · ` : ''}
                                                {sponsor.girls_supported_count || 0} girl(s) supported
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleSponsorListing(sponsor.id, !isListed)}
                                            className={`shrink-0 px-3.5 py-2 rounded-xl text-[11px] font-bold ${
                                                isListed ? 'bg-rose-50 text-rose-700' : 'bg-emerald-600 text-white'
                                            }`}
                                        >
                                            {isListed ? 'Remove listing' : 'Approve listing'}
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}

                {/* TAB 2: MOUs */}
                {activeTab === 'mous' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowMouModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Add Partner MOU</span>
                        </button>

                        {mous.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No MOUs uploaded yet.
                            </div>
                        ) : (
                            mous.map((mou) => (
                                <div key={mou.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#2D2638]">{mou.title}</p>
                                            <p className="text-[11px] text-[#7A6F8A]">{mou.hub?.organization_name}</p>
                                        </div>
                                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            mou.status === 'active' ? 'bg-emerald-50 text-emerald-700'
                                                : mou.status === 'expired' ? 'bg-rose-50 text-rose-700'
                                                    : 'bg-amber-50 text-amber-700'
                                        }`}>
                                            {mou.status}
                                        </span>
                                    </div>
                                    {mou.notes && <p className="text-[11px] text-[#5E546B]">{mou.notes}</p>}
                                    <div className="flex items-center justify-between pt-1">
                                        {mou.document_path ? (
                                            <a
                                                href={`/storage/${mou.document_path}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center space-x-1 text-[11px] font-bold text-[#7C3AED]"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>{mou.document_name || 'Download MOU'}</span>
                                            </a>
                                        ) : (
                                            <span className="text-[10.5px] text-[#8A7F99]">No file attached</span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('portal.admin.mous.destroy', mou.id), { preserveScroll: true })}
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

                {/* TAB 3: PARTNER COMMUNICATIONS */}
                {activeTab === 'comms' && (
                    <div className="space-y-3">
                        <button
                            type="button"
                            onClick={() => setShowCommModal(true)}
                            className="w-full py-3 rounded-2xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold flex items-center justify-center space-x-1.5 shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Log Partner Communication</span>
                        </button>

                        {communications.length === 0 ? (
                            <div className="bg-white/85 rounded-3xl p-6 text-center text-xs text-[#8A7F99] border border-white">
                                No partner communications logged yet.
                            </div>
                        ) : (
                            communications.map((c) => (
                                <div key={c.id} className="bg-white/85 backdrop-blur-xl rounded-[22px] p-4 border border-white shadow-2xs space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-[#2D2638]">{c.subject}</p>
                                            <p className="text-[11px] text-[#7A6F8A]">{c.hub?.organization_name}</p>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#7C3AED] text-[10px] font-bold uppercase">
                                            {c.channel}
                                        </span>
                                    </div>
                                    {c.notes && <p className="text-[11px] text-[#5E546B] leading-relaxed">{c.notes}</p>}
                                    <div className="flex items-center justify-between text-[10px] text-[#8A7F99] pt-1">
                                        <span>By {c.author?.name || 'Admin'}</span>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(route('portal.admin.communications.destroy', c.id), { preserveScroll: true })}
                                            className="text-rose-500 font-semibold"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>

            {/* MODAL: ADD MOU */}
            <AppModal
                open={showMouModal}
                onClose={() => setShowMouModal(false)}
                title="Upload Partner MOU"
            >
                <form onSubmit={handleStoreMou} className="space-y-3">
                    <select
                        required
                        value={mouForm.data.hub_id}
                        onChange={(e) => mouForm.setData('hub_id', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="">Select Support Organization</option>
                        {hubs.map((h) => (
                            <option key={h.id} value={h.id}>{h.organization_name}</option>
                        ))}
                    </select>
                    <input
                        type="text"
                        required
                        value={mouForm.data.title}
                        onChange={(e) => mouForm.setData('title', e.target.value)}
                        placeholder="MOU Title (e.g. 2026 Pad Distribution Agreement)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <select
                        value={mouForm.data.status}
                        onChange={(e) => mouForm.setData('status', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="expired">Expired</option>
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label className="block text-[10.5px] font-semibold text-[#5E546B] mb-1">Signed Date</label>
                            <input
                                type="date"
                                value={mouForm.data.signed_at}
                                onChange={(e) => mouForm.setData('signed_at', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                        </div>
                        <div>
                            <label className="block text-[10.5px] font-semibold text-[#5E546B] mb-1">Expiry Date</label>
                            <input
                                type="date"
                                value={mouForm.data.expires_at}
                                onChange={(e) => mouForm.setData('expires_at', e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                            />
                        </div>
                    </div>
                    <input
                        type="file"
                        accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                        onChange={(e) => mouForm.setData('document', e.target.files?.[0] || null)}
                        className="w-full text-xs"
                    />
                    <textarea
                        rows={2}
                        value={mouForm.data.notes}
                        onChange={(e) => mouForm.setData('notes', e.target.value)}
                        placeholder="Key terms or renewal notes..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <button
                        type="submit"
                        disabled={mouForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                    >
                        {mouForm.processing ? 'Saving...' : 'Save MOU'}
                    </button>
                </form>
            </AppModal>

            {/* MODAL: LOG COMMUNICATION */}
            <AppModal
                open={showCommModal}
                onClose={() => setShowCommModal(false)}
                title="Log Partner Communication"
            >
                <form onSubmit={handleStoreComm} className="space-y-3">
                    <select
                        required
                        value={commForm.data.hub_id}
                        onChange={(e) => commForm.setData('hub_id', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="">Select Support Organization</option>
                        {hubs.map((h) => (
                            <option key={h.id} value={h.id}>{h.organization_name}</option>
                        ))}
                    </select>
                    <select
                        value={commForm.data.channel}
                        onChange={(e) => commForm.setData('channel', e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        <option value="whatsapp">WhatsApp</option>
                        <option value="email">Email</option>
                        <option value="phone">Phone Call</option>
                        <option value="meeting">Meeting / Site Visit</option>
                    </select>
                    <input
                        type="text"
                        required
                        value={commForm.data.subject}
                        onChange={(e) => commForm.setData('subject', e.target.value)}
                        placeholder="Subject (e.g. Monthly pad restock confirmation)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <textarea
                        rows={3}
                        value={commForm.data.notes}
                        onChange={(e) => commForm.setData('notes', e.target.value)}
                        placeholder="Summary of discussion & next action..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                    />
                    <button
                        type="submit"
                        disabled={commForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold"
                    >
                        {commForm.processing ? 'Saving...' : 'Save Log'}
                    </button>
                </form>
            </AppModal>
            {/* DELETE ORGANIZATION CONFIRMATION MODAL */}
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
