import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    PORTAL_PERMISSIONS,
    SPECIALIST_TRACKS,
    getTrackLabel,
    getPermissionLabel,
} from '@/constants/specialistAccess';
import { ZAMBIA_PROVINCES, PROVINCE_NAMES } from '@/constants/zambiaLocations';
import { formatZambianPhonePreview } from '@/utils/formHelpers';
import {
    Search,
    UserPlus,
    Pencil,
    KeyRound,
    Trash2,
    CheckCircle2,
    Shield,
} from 'lucide-react';

const ROLE_TABS = [
    { id: 'all', label: 'All' },
    { id: 'primary_user', label: 'Girls' },
    { id: 'trusted_contact', label: 'Companions' },
    { id: 'community_partner', label: 'Partners' },
    { id: 'health_reviewer', label: 'Specialists' },
    { id: 'donor_sponsor', label: 'Sponsors' },
    { id: 'admin', label: 'Admins' },
];

const ROLE_SHORT_LABELS = {
    primary_user: 'Girl',
    trusted_contact: 'Companion',
    community_partner: 'Partner',
    health_reviewer: 'Specialist',
    donor_sponsor: 'Sponsor',
    admin: 'Admin',
};

const ROLE_LABELS = {
    primary_user: 'Girl / Member',
    trusted_contact: 'Companion / Parent',
    community_partner: 'Support Org',
    health_reviewer: 'Specialist',
    donor_sponsor: 'Sponsor',
    admin: 'Admin',
};

const ROLE_BADGE_STYLES = {
    primary_user: 'bg-rose-50 text-rose-700',
    trusted_contact: 'bg-sky-50 text-sky-700',
    community_partner: 'bg-amber-50 text-amber-700',
    health_reviewer: 'bg-purple-50 text-[#7C3AED]',
    donor_sponsor: 'bg-emerald-50 text-emerald-700',
    admin: 'bg-slate-900 text-white',
};

export default function AdminUsers({ users = [], counts = {}, adminRoleOptions = [], filters = {} }) {
    const { auth, flash, errors } = usePage().props;
    const currentUserId = auth?.user?.id;

    const [roleFilter, setRoleFilter] = useState(filters.role || 'all');
    const [searchText, setSearchText] = useState(filters.search || '');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [resettingUser, setResettingUser] = useState(null);

    const createForm = useForm({
        name: '',
        role: 'primary_user',
        email: '',
        phone: '',
        province: 'Lusaka',
        district: 'Lusaka',
        password: '',
        admin_scope: '',
    });

    const editForm = useForm({
        name: '',
        email: '',
        phone: '',
        role: 'primary_user',
        province: '',
        district: '',
        admin_scope: '',
        primary_track: 'clinician_midwife',
        credential_verification_status: 'unsubmitted',
        portal_permissions: [],
    });

    const passwordForm = useForm({
        password: '',
    });

    const createDistricts = ZAMBIA_PROVINCES[createForm.data.province] || ZAMBIA_PROVINCES.Lusaka;
    const editDistricts = ZAMBIA_PROVINCES[editForm.data.province] || ZAMBIA_PROVINCES.Lusaka;
    const createPhonePreview = formatZambianPhonePreview(createForm.data.phone);
    const editPhonePreview = formatZambianPhonePreview(editForm.data.phone);

    const applyFilter = (nextRole, nextSearch) => {
        router.get(
            route('portal.admin.users'),
            {
                ...(nextRole && nextRole !== 'all' ? { role: nextRole } : {}),
                ...(nextSearch?.trim() ? { search: nextSearch.trim() } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const openEdit = (u) => {
        setEditingUser(u);
        editForm.setData({
            name: u.name || '',
            email: u.email || '',
            phone: u.phone || '',
            role: u.role || 'primary_user',
            province: u.province || '',
            district: u.district || '',
            admin_scope: u.admin_scope || '',
            primary_track: u.primary_track || 'clinician_midwife',
            credential_verification_status: u.credential_verification_status || 'unsubmitted',
            portal_permissions: Array.isArray(u.portal_permissions) ? u.portal_permissions : [],
        });
    };

    const toggleEditPerm = (permId) => {
        const cur = editForm.data.portal_permissions || [];
        editForm.setData(
            'portal_permissions',
            cur.includes(permId) ? cur.filter((p) => p !== permId) : [...cur, permId]
        );
    };

    const handleCreate = (e) => {
        e.preventDefault();
        createForm.post(route('portal.admin.users.store'), {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                setShowCreateModal(false);
            },
        });
    };

    const handleUpdate = (e) => {
        e.preventDefault();
        if (!editingUser) return;
        editForm.patch(route('portal.admin.users.update', editingUser.id), {
            preserveScroll: true,
            onSuccess: () => setEditingUser(null),
        });
    };

    const handleResetPassword = (e) => {
        e.preventDefault();
        if (!resettingUser) return;
        passwordForm.post(route('portal.admin.users.reset-password', resettingUser.id), {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                setResettingUser(null);
            },
        });
    };

    const [deletingUser, setDeletingUser] = useState(null);
    const [deletingBusy, setDeletingBusy] = useState(false);

    const handleDelete = (u) => {
        if (u.id === currentUserId) return;
        setDeletingUser(u);
    };

    const handleConfirmDeleteUser = () => {
        if (!deletingUser || deletingBusy) return;
        setDeletingBusy(true);
        router.delete(route('portal.admin.users.destroy', deletingUser.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeletingBusy(false);
                setDeletingUser(null);
            },
        });
    };

    return (
        <MobileAppLayout
            title="Users"
            subtitle={`${counts.all || users.length} Registered Accounts`}
            backUrl="/portal/admin"
        >
            <Head title="User Management - Mwezi Admin" />

            <div className="space-y-4 pb-6">
                {flash?.success && (
                    <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {errors?.role && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                        {errors.role}
                    </div>
                )}

                {/* Search + Add User */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter(roleFilter, searchText);
                        }}
                        className="relative flex items-center"
                    >
                        <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 pointer-events-none" />
                        <input
                            type="search"
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            placeholder="Search name, email, phone, town..."
                            className="w-full min-w-0 pl-9 pr-3 py-2.5 rounded-2xl border border-slate-200 bg-white/90 text-xs"
                        />
                    </form>
                    <button
                        type="button"
                        onClick={() => setShowCreateModal(true)}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#7C3AED] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                    >
                        <UserPlus className="w-4 h-4" />
                        <span>Add</span>
                    </button>
                </div>

                {/* Role Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                    {ROLE_TABS.map((tab) => {
                        const active = roleFilter === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setRoleFilter(tab.id);
                                    applyFilter(tab.id, searchText);
                                }}
                                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition shrink-0 ${
                                    active
                                        ? 'bg-[#7C3AED] text-white'
                                        : 'bg-white/85 text-[#4A4158] border border-slate-200/80'
                                }`}
                            >
                                {tab.label} ({counts[tab.id] ?? 0})
                            </button>
                        );
                    })}
                </div>

                {/* Minimal Table Presentation */}
                <div className="bg-white/90 rounded-[22px] border border-slate-100 overflow-hidden">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3.5 py-2.5 bg-slate-50/90 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-[#8A7F99]">
                        <span>User</span>
                        <span className="text-right">Role</span>
                        <span className="w-[88px] text-right">Actions</span>
                    </div>

                    {users.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#7A6F8A]">
                            No users match your current filter.
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {users.map((u) => {
                                const isSelf = u.id === currentUserId;
                                const permCount = Array.isArray(u.portal_permissions) ? u.portal_permissions.length : 0;

                                return (
                                    <div
                                        key={u.id}
                                        className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3.5 py-2.5 hover:bg-purple-50/40 transition"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => openEdit(u)}
                                            className="min-w-0 text-left"
                                        >
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <p className="text-xs font-bold text-[#2D2638] leading-snug break-words">
                                                    {u.name}
                                                </p>
                                                {isSelf && (
                                                    <span className="px-1.5 py-0.5 rounded bg-purple-100 text-[#7C3AED] text-[9px] font-extrabold shrink-0">
                                                        YOU
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10.5px] text-[#7A6F8A] leading-snug break-all">
                                                {u.email || u.phone || u.username || 'No contact'}
                                                {permCount > 0 ? ` · ${permCount} tools` : ''}
                                            </p>
                                        </button>

                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                                                ROLE_BADGE_STYLES[u.role] || 'bg-slate-100 text-slate-700'
                                            }`}
                                        >
                                            {ROLE_SHORT_LABELS[u.role] || u.role}
                                        </span>

                                        <div className="flex items-center justify-end gap-1 w-[88px] shrink-0">
                                            <button
                                                type="button"
                                                onClick={() => openEdit(u)}
                                                className="w-7 h-7 rounded-lg bg-purple-50 text-[#7C3AED] flex items-center justify-center hover:bg-purple-100 transition"
                                                title="Edit role & access"
                                                aria-label={`Edit ${u.name}`}
                                            >
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setResettingUser(u);
                                                    passwordForm.reset();
                                                }}
                                                className="w-7 h-7 rounded-lg bg-slate-100 text-[#4A4158] flex items-center justify-center hover:bg-slate-200/80 transition"
                                                title="Reset password"
                                                aria-label={`Reset password for ${u.name}`}
                                            >
                                                <KeyRound className="w-3.5 h-3.5" />
                                            </button>
                                            {!isSelf ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(u)}
                                                    className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100 transition"
                                                    title="Delete user"
                                                    aria-label={`Delete ${u.name}`}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            ) : (
                                                <span className="w-7 h-7 shrink-0" />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* CREATE USER MODAL */}
            <AppModal open={showCreateModal} onClose={() => setShowCreateModal(false)} title="Add New User">
                <form onSubmit={handleCreate} className="space-y-3">
                    <input
                        type="text"
                        required
                        value={createForm.data.name}
                        onChange={(e) => createForm.setData('name', e.target.value)}
                        placeholder="Full Name"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <select
                        value={createForm.data.role}
                        onChange={(e) => createForm.setData('role', e.target.value)}
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        {Object.entries(ROLE_LABELS).map(([val, lbl]) => (
                            <option key={val} value={val}>
                                {lbl}
                            </option>
                        ))}
                    </select>
                    <input
                        type="email"
                        value={createForm.data.email}
                        onChange={(e) => createForm.setData('email', e.target.value)}
                        placeholder="Email address (optional if phone set)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    {createForm.errors.email && <p className="text-[10.5px] text-rose-600 -mt-2">{createForm.errors.email}</p>}
                    <input
                        type="tel"
                        value={createForm.data.phone}
                        onChange={(e) => createForm.setData('phone', e.target.value)}
                        placeholder="Phone number (e.g. 0977 123 456)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    {createPhonePreview.hint && (
                        <p className={`text-[10px] -mt-2 font-medium ${createPhonePreview.valid ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {createPhonePreview.valid ? `✓ ${createPhonePreview.hint}` : createPhonePreview.hint}
                        </p>
                    )}
                    {createForm.errors.phone && <p className="text-[10.5px] text-rose-600 -mt-2">{createForm.errors.phone}</p>}
                    <div className="grid grid-cols-2 gap-2">
                        <select
                            value={createForm.data.province}
                            onChange={(e) => {
                                const nextProv = e.target.value;
                                const towns = ZAMBIA_PROVINCES[nextProv] || [];
                                createForm.setData({ ...createForm.data, province: nextProv, district: towns[0] || '' });
                            }}
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                            {PROVINCE_NAMES.map((p) => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                        <select
                            value={createForm.data.district}
                            onChange={(e) => createForm.setData('district', e.target.value)}
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                            {createDistricts.map((d) => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>
                    {createForm.data.role === 'admin' && (
                        <select
                            value={createForm.data.admin_scope}
                            onChange={(e) => createForm.setData('admin_scope', e.target.value)}
                            className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                            {adminRoleOptions.length > 0 ? (
                                adminRoleOptions.map((opt) => (
                                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                                ))
                            ) : (
                                <>
                                    <option value="super_admin">Super Administrator</option>
                                    <option value="operations_admin">Operations Admin</option>
                                    <option value="safeguarding_officer">Safeguarding &amp; Moderation Officer</option>
                                    <option value="content_localization_admin">Content &amp; Localization Admin</option>
                                    <option value="partner_sponsorship_admin">Partner &amp; Sponsorship Admin</option>
                                    <option value="me_analyst">M&amp;E Impact Analyst</option>
                                </>
                            )}
                        </select>
                    )}
                    <input
                        type="password"
                        required
                        minLength={8}
                        value={createForm.data.password}
                        onChange={(e) => createForm.setData('password', e.target.value)}
                        placeholder="Temporary Password (min 8 chars)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <button
                        type="submit"
                        disabled={createForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {createForm.processing ? 'Creating...' : 'Create User'}
                    </button>
                </form>
            </AppModal>

            {/* EDIT USER MODAL */}
            <AppModal open={Boolean(editingUser)} onClose={() => setEditingUser(null)} title={`Edit · ${editingUser?.name || ''}`}>
                <form onSubmit={handleUpdate} className="space-y-3">
                    <input
                        type="text"
                        required
                        value={editForm.data.name}
                        onChange={(e) => editForm.setData('name', e.target.value)}
                        placeholder="Full Name"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <select
                        value={editForm.data.role}
                        onChange={(e) => editForm.setData('role', e.target.value)}
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                        {Object.entries(ROLE_LABELS).map(([val, lbl]) => (
                            <option key={val} value={val}>
                                {lbl}
                            </option>
                        ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                        <input
                            type="email"
                            value={editForm.data.email}
                            onChange={(e) => editForm.setData('email', e.target.value)}
                            placeholder="Email"
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        />
                        <input
                            type="tel"
                            value={editForm.data.phone}
                            onChange={(e) => editForm.setData('phone', e.target.value)}
                            placeholder="Phone"
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        <select
                            value={editForm.data.province || 'Lusaka'}
                            onChange={(e) => {
                                const nextProv = e.target.value;
                                const towns = ZAMBIA_PROVINCES[nextProv] || [];
                                editForm.setData({ ...editForm.data, province: nextProv, district: towns[0] || '' });
                            }}
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                            {PROVINCE_NAMES.map((p) => (
                                <option key={p} value={p}>{p}</option>
                            ))}
                        </select>
                        <select
                            value={editForm.data.district}
                            onChange={(e) => editForm.setData('district', e.target.value)}
                            className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                            {!editDistricts.includes(editForm.data.district) && editForm.data.district && (
                                <option value={editForm.data.district}>{editForm.data.district}</option>
                            )}
                            {editDistricts.map((d) => (
                                <option key={d} value={d}>{d}</option>
                            ))}
                        </select>
                    </div>
                    {editPhonePreview.hint && (
                        <p className={`text-[10px] -mt-2 font-medium ${editPhonePreview.valid ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {editPhonePreview.valid ? `✓ ${editPhonePreview.hint}` : editPhonePreview.hint}
                        </p>
                    )}
                    {(editForm.errors.email || editForm.errors.phone || editForm.errors.name) && (
                        <p className="text-[10.5px] text-rose-600">
                            {editForm.errors.name || editForm.errors.email || editForm.errors.phone}
                        </p>
                    )}

                    {editForm.data.role === 'admin' && (
                        <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-slate-700">Administration Role</label>
                            <select
                                value={editForm.data.admin_scope || 'super_admin'}
                                onChange={(e) => editForm.setData('admin_scope', e.target.value)}
                                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                {adminRoleOptions.length > 0 ? (
                                    adminRoleOptions.map((opt) => (
                                        <option key={opt.key} value={opt.key}>{opt.label}</option>
                                    ))
                                ) : (
                                    <>
                                        <option value="super_admin">Super Administrator</option>
                                        <option value="operations_admin">Operations Admin</option>
                                        <option value="safeguarding_officer">Safeguarding &amp; Moderation Officer</option>
                                        <option value="content_localization_admin">Content &amp; Localization Admin</option>
                                        <option value="partner_sponsorship_admin">Partner &amp; Sponsorship Admin</option>
                                        <option value="me_analyst">M&amp;E Impact Analyst</option>
                                    </>
                                )}
                            </select>
                        </div>
                    )}

                    {editForm.data.role === 'health_reviewer' && (
                        <div className="grid grid-cols-2 gap-2">
                            <select
                                value={editForm.data.primary_track}
                                onChange={(e) => editForm.setData('primary_track', e.target.value)}
                                className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                {SPECIALIST_TRACKS.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.label}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={editForm.data.credential_verification_status}
                                onChange={(e) => editForm.setData('credential_verification_status', e.target.value)}
                                className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                            >
                                <option value="unsubmitted">Unsubmitted</option>
                                <option value="submitted">Submitted</option>
                                <option value="approved">Approved</option>
                                <option value="changes_requested">Changes Requested</option>
                                <option value="rejected">Declined</option>
                            </select>
                        </div>
                    )}

                    {(editForm.data.role === 'health_reviewer' || editForm.data.role === 'community_partner') && (
                        <div className="space-y-1.5 pt-1">
                            <p className="text-[11px] font-bold text-[#4A4158] flex items-center gap-1">
                                <Shield className="w-3.5 h-3.5 text-[#7C3AED]" />
                                <span>Granted Tool Permissions</span>
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {PORTAL_PERMISSIONS.map((perm) => {
                                    const active = (editForm.data.portal_permissions || []).includes(perm.id);
                                    return (
                                        <button
                                            key={perm.id}
                                            type="button"
                                            onClick={() => toggleEditPerm(perm.id)}
                                            className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border transition ${
                                                active
                                                    ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                                                    : 'bg-white text-[#4A4158] border-slate-200'
                                            }`}
                                        >
                                            {active ? '✓ ' : ''}{perm.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={editForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {editForm.processing ? 'Saving...' : 'Save Changes'}
                    </button>

                    {editingUser && editingUser.id !== currentUserId && (
                        <button
                            type="button"
                            onClick={() => {
                                const target = editingUser;
                                setEditingUser(null);
                                setDeletingUser(target);
                            }}
                            className="w-full py-2.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Account Permanently</span>
                        </button>
                    )}
                </form>
            </AppModal>

            {/* RESET PASSWORD MODAL */}
            <AppModal
                open={Boolean(resettingUser)}
                onClose={() => setResettingUser(null)}
                title={`Reset Password · ${resettingUser?.name || ''}`}
            >
                <form onSubmit={handleResetPassword} className="space-y-3">
                    <input
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.data.password}
                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                        placeholder="New Temporary Password (min 8 chars)"
                        className="w-full min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                    <button
                        type="submit"
                        disabled={passwordForm.processing}
                        className="w-full py-3 rounded-full bg-[#7C3AED] text-white text-xs font-bold disabled:opacity-50"
                    >
                        {passwordForm.processing ? 'Updating...' : 'Set New Password'}
                    </button>
                </form>
            </AppModal>
            {/* DELETE USER CONFIRMATION MODAL */}
            <AppModal
                open={Boolean(deletingUser)}
                onClose={() => !deletingBusy && setDeletingUser(null)}
                title="Delete User Permanently"
            >
                <div className="space-y-3">
                    <p className="text-xs text-[#4A4158] leading-relaxed">
                        Permanently delete <strong className="text-[#2D2638]">{deletingUser?.name}</strong>
                        {deletingUser?.email || deletingUser?.phone ? ` (${deletingUser.email || deletingUser.phone})` : ''}?
                        This removes their account, any organization they solely manage, uploaded files, messages, and all associated platform data. This cannot be undone.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            disabled={deletingBusy}
                            onClick={() => setDeletingUser(null)}
                            className="flex-1 py-2.5 rounded-full bg-slate-100 text-[#4A4158] text-xs font-bold"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deletingBusy}
                            onClick={handleConfirmDeleteUser}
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
