import React, { useState, useRef, useEffect } from 'react';
import { Head, useForm, Link, router, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import { useTranslation } from '@/i18n/LanguageContext';
import { applyAppearance } from '@/utils/theme';
import {
    X,
    Plus,
    Pencil,
    LifeBuoy,
    FileText,
    Bell,
    Shield,
    Sun,
    Moon,
    Monitor,
    Contrast,
    ChevronRight,
    ChevronLeft,
    Camera,
    Image as ImageIcon,
    FolderOpen,
    Search,
    UploadCloud,
    Trash2,
    Download,
    Lock,
    KeyRound,
    Eye,
    EyeOff,
    ShieldCheck,
    CheckCircle2,
    LogOut,
    Headphones,
    Smartphone,
    Users,
} from 'lucide-react';

const HELP_TOPICS = [
    {
        id: 'getting_started',
        title: 'Getting Started',
        answer: 'Track your cycle from the Home or Track tab, chat privately with Luna AI anytime, and browse verified guides in the Learn Hub.',
    },
    {
        id: 'account_profile',
        title: 'Account & Profile',
        answer: 'Tap your avatar to update your profile photo, tap Edit Bio to update your bio, or tap Edit Profile to change your name, email, or phone number.',
    },
    {
        id: 'privacy_security',
        title: 'Privacy & Security',
        answer: 'Open Security to update your password, enable a 4-digit Quick-Lock PIN, turn on Two-Factor protection, or manage Discreet Study Mode.',
    },
    {
        id: 'troubleshooting',
        title: 'Troubleshooting',
        answer: 'If the app appears outdated on your phone, swipe closed and reopen it. You can also contact Mwezi Support or dial 116 / 992 toll-free in Zambia.',
    },
];

function formatBytes(bytes = 0) {
    if (!bytes) return '0 KB';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ProfileIndex({
    auth,
    privacy,
    documents = [],
    notificationPreferences = {},
    appearancePreferences = {},
    loginActivity = [],
    stats = {},
}) {
    const { flash } = usePage().props;
    const { locale, setLocale, languages } = useTranslation();
    const user = auth.user;

    // Active sub-screen: 'main' | 'avatar' | 'bio' | 'edit_profile' | 'help' | 'documents' | 'notifications' | 'security' | 'appearance'
    const [activeView, setActiveView] = useState('main');

    // Flow 1: Profile Picture states
    const [avatarStep, setAvatarStep] = useState('options'); // 'options' | 'source' | 'preview'
    const [avatarPreviewUrl, setAvatarPreviewUrl] = useState(null);
    const galleryInputRef = useRef(null);
    const cameraInputRef = useRef(null);
    const filesInputRef = useRef(null);
    const avatarForm = useForm({ avatar: null });

    // Flow 2: Edit Bio form
    const bioForm = useForm({ bio: user?.bio || '' });

    // Flow 3: Edit Profile form
    const profileForm = useForm({
        name: user?.name || '',
        email: user?.email || '',
        phone: user?.phone || '',
        gender: user?.gender || '',
        has_personal_cycle: Boolean(user?.has_personal_cycle),
    });

    // Flow 4: Help search & expanded topic
    const [helpSearch, setHelpSearch] = useState('');
    const [openHelpId, setOpenHelpId] = useState(null);

    // Flow 5: Documents upload
    const docInputRef = useRef(null);
    const docForm = useForm({ document: null, title: '' });

    // Flow 6: Notification Settings
    const notifForm = useForm({
        push: notificationPreferences.push ?? true,
        email: notificationPreferences.email ?? true,
        activity: notificationPreferences.activity ?? true,
        messages: notificationPreferences.messages ?? true,
        frequency: notificationPreferences.frequency || 'all',
    });

    // Flow 7: Security Settings (Change Password, 2FA, 4-Digit PIN, Login Activity)
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showLoginActivity, setShowLoginActivity] = useState(false);
    const [showPinPanel, setShowPinPanel] = useState(false);
    const [showCurrentPw, setShowCurrentPw] = useState(false);
    const [showNewPw, setShowNewPw] = useState(false);
    const [showConfirmPw, setShowConfirmPw] = useState(false);
    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const pinForm = useForm({ pin: '' });

    // Flow 8: Appearance Settings
    const appearanceForm = useForm({
        theme: appearancePreferences.theme || 'light',
        font_size: appearancePreferences.font_size || 'medium',
        preferred_language: user?.preferred_language || locale || 'en',
    });

    // Apply theme (light / dark / system) & font size live to document root
    useEffect(() => {
        applyAppearance({
            theme: appearanceForm.data.theme,
            font_size: appearanceForm.data.font_size,
        });
    }, [appearanceForm.data.theme, appearanceForm.data.font_size]);

    const handleClose = () => {
        if (activeView !== 'main') {
            setActiveView('main');
            setAvatarStep('options');
            setAvatarPreviewUrl(null);
            return;
        }
        const homeByRole = {
            admin: '/portal/admin',
            community_partner: '/portal/partner',
            health_reviewer: '/portal/reviewer',
        };
        router.visit(homeByRole[user?.role] || '/dashboard');
    };

    const handleSelectAvatarFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        avatarForm.setData('avatar', file);
        setAvatarPreviewUrl(URL.createObjectURL(file));
        setAvatarStep('preview');
    };

    const handleSaveAvatar = () => {
        avatarForm.post(route('profile.avatar'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setAvatarPreviewUrl(null);
                setAvatarStep('options');
                setActiveView('main');
            },
        });
    };

    const handleRemoveAvatar = () => {
        router.post(
            route('profile.avatar'),
            { remove_avatar: true },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setAvatarStep('options');
                    setActiveView('main');
                },
            }
        );
    };

    const handleSaveBio = (e) => {
        e.preventDefault();
        bioForm.patch(route('profile.update'), {
            preserveScroll: true,
            onSuccess: () => setActiveView('main'),
        });
    };

    const handleSaveProfile = (e) => {
        e.preventDefault();
        profileForm.patch(route('profile.update'), {
            preserveScroll: true,
            onSuccess: () => setActiveView('main'),
        });
    };

    const handleUploadDocument = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        router.post(
            route('profile.documents.store'),
            { document: file },
            {
                forceFormData: true,
                preserveScroll: true,
            }
        );
        e.target.value = '';
    };

    const handleGenerateStrongPassword = () => {
        const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        const lower = 'abcdefghijkmnopqrstuvwxyz';
        const digits = '23456789';
        const symbols = '!@#$%^&*-_';
        const all = upper + lower + digits + symbols;
        const pick = (pool) => {
            const arr = new Uint32Array(1);
            if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
                window.crypto.getRandomValues(arr);
                return pool[arr[0] % pool.length];
            }
            return pool[Math.floor(Math.random() * pool.length)];
        };
        const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
        for (let i = chars.length; i < 16; i += 1) chars.push(pick(all));
        const generated = chars.sort(() => Math.random() - 0.5).join('');
        passwordForm.setData((prev) => ({
            ...prev,
            password: generated,
            password_confirmation: generated,
        }));
        setShowNewPw(true);
        setShowConfirmPw(true);
    };

    const handleUpdatePassword = (e) => {
        e.preventDefault();
        passwordForm.put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                setShowChangePassword(false);
            },
        });
    };

    const handleSetPin = (e) => {
        e.preventDefault();
        pinForm.post(route('profile.pin'), {
            preserveScroll: true,
            onSuccess: () => pinForm.reset(),
        });
    };

    const handleToggleTwoFactor = () => {
        router.patch(
            route('profile.security'),
            { two_factor_enabled: !user?.two_factor_enabled },
            { preserveScroll: true }
        );
    };

    const handleSaveNotifications = (e) => {
        e.preventDefault();
        notifForm.patch(route('profile.notifications'), {
            preserveScroll: true,
            onSuccess: () => setActiveView('main'),
        });
    };

    const handleSaveAppearance = (nextData) => {
        if (nextData.preferred_language) {
            setLocale(nextData.preferred_language);
        }
        router.patch(route('profile.appearance'), nextData, { preserveScroll: true });
    };

    const viewTitles = {
        main: 'Profile',
        avatar: 'Update Profile Picture',
        bio: 'Edit Bio',
        edit_profile: 'Edit Profile',
        help: 'Help & Support',
        documents: 'My Documents',
        notifications: 'Notification Settings',
        security: 'Security Settings',
        appearance: 'Appearance Settings',
    };

    const filteredHelp = HELP_TOPICS.filter(
        (item) =>
            item.title.toLowerCase().includes(helpSearch.toLowerCase()) ||
            item.answer.toLowerCase().includes(helpSearch.toLowerCase())
    );

    return (
        <MobileAppLayout title="Profile" hideHeader={true} showNav={true}>
            <Head title="Profile - Mwezi" />

            {/* Hidden File Inputs for Avatar & Documents */}
            <input ref={galleryInputRef} type="file" accept="image/*" className="hidden" onChange={handleSelectAvatarFile} />
            <input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleSelectAvatarFile} />
            <input ref={filesInputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleSelectAvatarFile} />
            <input ref={docInputRef} type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" className="hidden" onChange={handleUploadDocument} />

            <div className="space-y-4 pb-4">
                {/* TOP PROFILE HEADER BAR (Flow 9: Close X) */}
                <div className="flex items-center justify-between pb-3 border-b border-white/80">
                    <div className="flex items-center space-x-2 min-w-0">
                        {activeView !== 'main' && (
                            <button
                                type="button"
                                onClick={() => {
                                    setActiveView('main');
                                    setAvatarStep('options');
                                    setAvatarPreviewUrl(null);
                                }}
                                className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-white flex items-center justify-center text-[#2D2638] transition active:scale-95 shrink-0"
                                aria-label="Back to Profile"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                        )}
                        <h1 className="text-[22px] font-bold tracking-tight text-[#2D2638] leading-tight">
                            {viewTitles[activeView]}
                        </h1>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Close Profile"
                        className="w-9 h-9 rounded-full bg-slate-200/80 hover:bg-slate-200 text-[#2D2638] flex items-center justify-center transition active:scale-95 shrink-0"
                    >
                        <X className="w-4 h-4 stroke-[2.4]" />
                    </button>
                </div>

                {flash?.success && (
                    <div className="flex items-center space-x-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-medium">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* ========================================================= */}
                {/* MAIN PROFILE MENU                                         */}
                {/* ========================================================= */}
                {activeView === 'main' && (
                    <div className="space-y-4 animate-fadeIn">
                        {/* Profile Identity Block */}
                        <div className="flex items-center space-x-4 px-1 pt-1">
                            {/* Avatar + Plus Button (Flow 1) */}
                            <button
                                type="button"
                                onClick={() => {
                                    setAvatarStep('options');
                                    setActiveView('avatar');
                                }}
                                className="relative w-[84px] h-[84px] rounded-[22px] bg-slate-200/85 border border-white shadow-xs flex items-center justify-center shrink-0 overflow-visible group active:scale-95 transition"
                                aria-label="Update profile picture"
                            >
                                {user?.avatar ? (
                                    <img
                                        src={user.avatar}
                                        alt={user.name}
                                        className="w-full h-full object-cover rounded-[22px]"
                                    />
                                ) : (
                                    <span className="text-3xl font-extrabold text-[#3C334B]">
                                        {(user?.name || 'M').charAt(0).toUpperCase()}
                                    </span>
                                )}
                                <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#2D2638] text-white border-2 border-white flex items-center justify-center shadow-sm">
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                </span>
                            </button>

                            {/* Name, Edit Bio (Flow 2), Edit Profile (Flow 3) */}
                            <div className="flex-1 min-w-0 space-y-1.5">
                                <div>
                                    <h2 className="text-lg font-bold text-[#2D2638] leading-tight break-words">
                                        {user?.name || 'Member'}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setActiveView('bio')}
                                        className="text-xs text-[#7A6F8A] hover:text-[#7C3AED] font-medium leading-snug max-w-full block text-left break-words transition"
                                    >
                                        {user?.bio ? user.bio : 'Edit Bio'}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setActiveView('edit_profile')}
                                    className="w-full py-2 px-3.5 rounded-xl bg-white/90 hover:bg-white border border-slate-200/90 shadow-2xs text-xs font-semibold text-[#2D2638] flex items-center justify-center space-x-1.5 transition active:scale-[0.98]"
                                >
                                    <Pencil className="w-3.5 h-3.5 text-[#5E546B]" />
                                    <span>Edit Profile</span>
                                </button>
                            </div>
                        </div>

                        {/* Menu Group 1: Help, Documents, Notifications */}
                        <div className="bg-white/90 backdrop-blur-xl rounded-[22px] border border-white shadow-2xs divide-y divide-slate-100/90 overflow-hidden">
                            {[
                                { id: 'help', label: 'Help', icon: LifeBuoy },
                                { id: 'documents', label: 'Documents', icon: FileText, badge: documents.length || null },
                                { id: 'notifications', label: 'Notifications', icon: Bell },
                            ].map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setActiveView(item.id)}
                                        className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-purple-50/40 transition active:scale-[0.99]"
                                    >
                                        <div className="flex items-center space-x-3.5">
                                            <Icon className="w-5 h-5 text-[#2D2638] stroke-[1.8]" />
                                            <span className="text-[15px] font-medium text-[#2D2638]">{item.label}</span>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            {item.badge ? (
                                                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#7C3AED] text-[10.5px] font-bold">
                                                    {item.badge}
                                                </span>
                                            ) : null}
                                            <ChevronRight className="w-4 h-4 text-[#8A7F99]" />
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Menu Group 2: Security, Appearance */}
                        <div className="bg-white/90 backdrop-blur-xl rounded-[22px] border border-white shadow-2xs divide-y divide-slate-100/90 overflow-hidden">
                            {[
                                { id: 'security', label: 'Security', icon: Shield },
                                { id: 'appearance', label: 'Appearance', icon: Contrast },
                            ].map((item) => {
                                const Icon = item.icon;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => setActiveView(item.id)}
                                        className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-purple-50/40 transition active:scale-[0.99]"
                                    >
                                        <div className="flex items-center space-x-3.5">
                                            <Icon className="w-5 h-5 text-[#2D2638] stroke-[1.8]" />
                                            <span className="text-[15px] font-medium text-[#2D2638]">{item.label}</span>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-[#8A7F99]" />
                                    </button>
                                );
                            })}
                            <Link
                                href="/team"
                                className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-purple-50/40 transition active:scale-[0.99]"
                            >
                                <div className="flex items-center space-x-3.5">
                                    <Users className="w-5 h-5 text-[#2D2638] stroke-[1.8]" />
                                    <span className="text-[15px] font-medium text-[#2D2638]">Mwezi Team</span>
                                </div>
                                <ChevronRight className="w-4 h-4 text-[#8A7F99]" />
                            </Link>
                        </div>

                        {/* Sign Out */}
                        <div className="pt-1">
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="w-full py-3 rounded-2xl bg-white/80 hover:bg-rose-50 border border-white text-rose-600 font-semibold text-xs flex items-center justify-center space-x-2 transition active:scale-[0.99]"
                            >
                                <LogOut className="w-4 h-4" />
                                <span>Sign Out of Mwezi</span>
                            </Link>
                        </div>
                    </div>
                )}

                {/* ========================================================= */}
                {/* FLOW 1: PROFILE PICTURE (Options -> Source -> Preview)    */}
                {/* ========================================================= */}
                {activeView === 'avatar' && (
                    <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-4 animate-fadeIn">
                        {avatarStep === 'options' && (
                            <>
                                <div className="w-24 h-24 rounded-full bg-slate-100 border-2 border-purple-100 mx-auto flex items-center justify-center overflow-hidden">
                                    {user?.avatar ? (
                                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-3xl font-extrabold text-[#3C334B]">
                                            {(user?.name || 'M').charAt(0).toUpperCase()}
                                        </span>
                                    )}
                                </div>
                                <div className="space-y-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setAvatarStep('source')}
                                        className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition"
                                    >
                                        Choose Photo
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => cameraInputRef.current?.click()}
                                        className="w-full py-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#2D2638] text-xs font-semibold transition"
                                    >
                                        Take Photo
                                    </button>
                                    {user?.avatar && (
                                        <button
                                            type="button"
                                            onClick={handleRemoveAvatar}
                                            className="w-full py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold transition"
                                        >
                                            Remove Photo
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setActiveView('main')}
                                        className="w-full py-2.5 text-xs font-semibold text-[#6E637C]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </>
                        )}

                        {avatarStep === 'source' && (
                            <div className="space-y-2.5">
                                <p className="text-xs font-bold text-[#2D2638] text-center">Select Image Source</p>
                                {[
                                    { label: 'Gallery', icon: ImageIcon, action: () => galleryInputRef.current?.click() },
                                    { label: 'Camera', icon: Camera, action: () => cameraInputRef.current?.click() },
                                    { label: 'Files', icon: FolderOpen, action: () => filesInputRef.current?.click() },
                                ].map((src) => {
                                    const Icon = src.icon;
                                    return (
                                        <button
                                            key={src.label}
                                            type="button"
                                            onClick={src.action}
                                            className="w-full px-4 py-3.5 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 flex items-center space-x-3 text-xs font-semibold text-[#2D2638] transition"
                                        >
                                            <Icon className="w-4 h-4 text-[#7C3AED]" />
                                            <span>{src.label}</span>
                                        </button>
                                    );
                                })}
                                <button
                                    type="button"
                                    onClick={() => setAvatarStep('options')}
                                    className="w-full py-2.5 text-xs font-semibold text-[#6E637C]"
                                >
                                    Cancel
                                </button>
                            </div>
                        )}

                        {avatarStep === 'preview' && (
                            <div className="space-y-4 text-center">
                                <p className="text-xs font-bold text-[#2D2638]">Preview &amp; Confirm</p>
                                <div className="w-28 h-28 rounded-full mx-auto overflow-hidden border-2 border-[#7C3AED] shadow-md">
                                    {avatarPreviewUrl && (
                                        <img src={avatarPreviewUrl} alt="Preview" className="w-full h-full object-cover" />
                                    )}
                                </div>
                                <div className="space-y-2">
                                    <button
                                        type="button"
                                        disabled={avatarForm.processing}
                                        onClick={handleSaveAvatar}
                                        className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition disabled:opacity-50"
                                    >
                                        {avatarForm.processing ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAvatarPreviewUrl(null);
                                            setAvatarStep('options');
                                        }}
                                        className="w-full py-2.5 text-xs font-semibold text-[#6E637C]"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* ========================================================= */}
                {/* FLOW 2: EDIT BIO                                          */}
                {/* ========================================================= */}
                {activeView === 'bio' && (
                    <form onSubmit={handleSaveBio} className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-4 animate-fadeIn">
                        <div className="relative">
                            <textarea
                                rows={4}
                                maxLength={150}
                                value={bioForm.data.bio}
                                onChange={(e) => bioForm.setData('bio', e.target.value)}
                                placeholder="Write a short bio about yourself..."
                                className="w-full p-3.5 pb-7 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                            />
                            <span className="absolute bottom-2.5 right-3 text-[10.5px] text-[#8A7F99] font-medium">
                                {(bioForm.data.bio || '').length}/150
                            </span>
                        </div>
                        <div className="space-y-2">
                            <button
                                type="submit"
                                disabled={bioForm.processing}
                                className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition"
                            >
                                {bioForm.processing ? 'Saving...' : 'Save'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveView('main')}
                                className="w-full py-2.5 text-xs font-semibold text-[#6E637C]"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                {/* ========================================================= */}
                {/* FLOW 3: EDIT PROFILE (Name, Email, Phone)                 */}
                {/* ========================================================= */}
                {activeView === 'edit_profile' && (
                    <form onSubmit={handleSaveProfile} className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-3.5 animate-fadeIn">
                        <div>
                            <label className="block text-xs font-semibold text-[#3C334B] mb-1">Name</label>
                            <input
                                type="text"
                                required
                                value={profileForm.data.name}
                                onChange={(e) => profileForm.setData('name', e.target.value)}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED]"
                            />
                            {profileForm.errors.name && <p className="text-[11px] text-rose-600 mt-1">{profileForm.errors.name}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[#3C334B] mb-1">Email</label>
                            <input
                                type="email"
                                value={profileForm.data.email}
                                onChange={(e) => profileForm.setData('email', e.target.value)}
                                placeholder="name@example.com"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED]"
                            />
                            {profileForm.errors.email && <p className="text-[11px] text-rose-600 mt-1">{profileForm.errors.email}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[#3C334B] mb-1">Phone</label>
                            <input
                                type="tel"
                                value={profileForm.data.phone}
                                onChange={(e) => profileForm.setData('phone', e.target.value)}
                                placeholder="+260 97 123 4567"
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED]"
                            />
                            {profileForm.errors.phone && <p className="text-[11px] text-rose-600 mt-1">{profileForm.errors.phone}</p>}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-[#3C334B] mb-1">Gender</label>
                            <select
                                value={profileForm.data.gender || ''}
                                onChange={(e) => {
                                    const nextGender = e.target.value;
                                    profileForm.setData((prev) => ({
                                        ...prev,
                                        gender: nextGender,
                                        has_personal_cycle: nextGender === 'male' ? false : prev.has_personal_cycle,
                                    }));
                                }}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED]"
                            >
                                <option value="">Not specified</option>
                                <option value="female">Female</option>
                                <option value="male">Male</option>
                            </select>
                        </div>
                        {profileForm.data.gender === 'female' && (
                            <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer select-none bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                                <input
                                    type="checkbox"
                                    checked={Boolean(profileForm.data.has_personal_cycle)}
                                    onChange={(e) => profileForm.setData('has_personal_cycle', e.target.checked)}
                                    className="w-4 h-4 rounded border-slate-300 text-[#6D28D9] focus:ring-[#6D28D9]"
                                />
                                <span className="text-[11.5px] font-medium">
                                    Enable personal Cycle Tracker (I still have my cycle)
                                </span>
                            </label>
                        )}
                        <div className="grid grid-cols-2 gap-2 pt-2">
                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition"
                            >
                                {profileForm.processing ? 'Saving...' : 'Save'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveView('main')}
                                className="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#3C334B] text-xs font-semibold transition"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                )}

                {/* ========================================================= */}
                {/* FLOW 4: HELP & SUPPORT                                    */}
                {/* ========================================================= */}
                {activeView === 'help' && (
                    <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-3.5 animate-fadeIn">
                        <div className="relative flex items-center">
                            <Search className="w-4 h-4 text-[#8A7F99] absolute left-3.5 pointer-events-none" />
                            <input
                                type="text"
                                value={helpSearch}
                                onChange={(e) => setHelpSearch(e.target.value)}
                                placeholder="Search help topics..."
                                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#2D2638] focus:outline-none focus:border-[#7C3AED]"
                            />
                        </div>

                        <div className="divide-y divide-slate-100">
                            {filteredHelp.map((topic) => {
                                const isOpen = openHelpId === topic.id;
                                return (
                                    <div key={topic.id} className="py-2.5">
                                        <button
                                            type="button"
                                            onClick={() => setOpenHelpId(isOpen ? null : topic.id)}
                                            className="w-full flex items-center justify-between text-left py-1"
                                        >
                                            <span className="text-xs font-semibold text-[#2D2638]">{topic.title}</span>
                                            <ChevronRight className={`w-4 h-4 text-[#8A7F99] transition-transform ${isOpen ? 'rotate-90 text-[#7C3AED]' : ''}`} />
                                        </button>
                                        {isOpen && (
                                            <p className="text-[11.5px] text-[#5E546B] leading-relaxed pt-1.5 pb-1">
                                                {topic.answer}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <Link
                            href="/support"
                            className="w-full py-3 rounded-xl bg-slate-50 hover:bg-purple-50 border border-slate-200 text-xs font-bold text-[#2D2638] flex items-center justify-center space-x-2 transition"
                        >
                            <Headphones className="w-4 h-4 text-[#7C3AED]" />
                            <span>Contact Support</span>
                        </Link>
                    </div>
                )}

                {/* ========================================================= */}
                {/* FLOW 5: MY DOCUMENTS                                      */}
                {/* ========================================================= */}
                {activeView === 'documents' && (
                    <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-4 animate-fadeIn">
                        <button
                            type="button"
                            onClick={() => docInputRef.current?.click()}
                            className="w-full py-7 px-4 rounded-2xl border-2 border-dashed border-purple-200 hover:border-[#7C3AED] bg-purple-50/30 hover:bg-purple-50/60 flex flex-col items-center justify-center text-center space-y-1.5 transition"
                        >
                            <UploadCloud className="w-7 h-7 text-[#7C3AED]" />
                            <span className="text-xs font-bold text-[#2D2638]">Upload Document</span>
                            <span className="text-[10.5px] text-[#7A6F8A]">PDF, DOC, DOCX, PNG, JPG (max 10 MB)</span>
                        </button>

                        <div className="space-y-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A7F99] block">
                                Your Documents ({documents.length})
                            </span>
                            {documents.length === 0 ? (
                                <p className="text-xs text-[#8A7F99] text-center py-4">No documents uploaded yet.</p>
                            ) : (
                                documents.map((doc) => (
                                    <div key={doc.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
                                        <div className="flex items-center space-x-2.5 min-w-0">
                                            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                                <FileText className="w-4 h-4" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold text-[#2D2638] leading-snug break-all">{doc.file_name}</p>
                                                <p className="text-[10px] text-[#8A7F99]">{formatBytes(doc.file_size)}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center space-x-1 shrink-0">
                                            <a
                                                href={`/storage/${doc.file_path}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="p-2 text-[#7C3AED] hover:bg-purple-50 rounded-lg"
                                                title="Download"
                                            >
                                                <Download className="w-4 h-4" />
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => router.delete(route('profile.documents.destroy', doc.id), { preserveScroll: true })}
                                                className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"
                                                title="Delete"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* ========================================================= */}
                {/* FLOW 6: NOTIFICATION SETTINGS                             */}
                {/* ========================================================= */}
                {activeView === 'notifications' && (
                    <form onSubmit={handleSaveNotifications} className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-4 animate-fadeIn">
                        <div className="space-y-3">
                            {[
                                { key: 'push', label: 'Push Notifications' },
                                { key: 'email', label: 'Email Notifications' },
                                { key: 'activity', label: 'Activity Alerts' },
                                { key: 'messages', label: 'Messages' },
                            ].map((item) => {
                                const enabled = Boolean(notifForm.data[item.key]);
                                return (
                                    <div key={item.key} className="flex items-center justify-between py-1">
                                        <span className="text-xs font-semibold text-[#2D2638]">{item.label}</span>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={enabled}
                                            onClick={() => notifForm.setData(item.key, !enabled)}
                                            className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center ${
                                                enabled ? 'bg-[#7C3AED] justify-end' : 'bg-slate-200 justify-start'
                                            }`}
                                        >
                                            <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#2D2638]">Notification Frequency</span>
                            <select
                                value={notifForm.data.frequency}
                                onChange={(e) => notifForm.setData('frequency', e.target.value)}
                                className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#2D2638]"
                            >
                                <option value="all">All Updates</option>
                                <option value="daily">Daily Digest</option>
                                <option value="important">Important Only</option>
                            </select>
                        </div>

                        <button
                            type="submit"
                            disabled={notifForm.processing}
                            className="w-full py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold transition"
                        >
                            {notifForm.processing ? 'Saving...' : 'Save Changes'}
                        </button>
                    </form>
                )}

                {/* ========================================================= */}
                {/* FLOW 7: SECURITY SETTINGS                                 */}
                {/* ========================================================= */}
                {activeView === 'security' && (
                    <div className="space-y-3 animate-fadeIn">
                        <div className="bg-white/90 backdrop-blur-xl rounded-[24px] border border-white shadow-2xs divide-y divide-slate-100 overflow-hidden">
                            {/* 7A. Change Password */}
                            <div className="p-4 space-y-3">
                                <button
                                    type="button"
                                    onClick={() => setShowChangePassword((prev) => !prev)}
                                    className="w-full flex items-center justify-between text-left"
                                >
                                    <div className="flex items-center space-x-3">
                                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                            <Lock className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#2D2638]">Change Password</p>
                                            <p className="text-[10.5px] text-[#7A6F8A]">Update your password</p>
                                        </div>
                                    </div>
                                    <ChevronRight className={`w-4 h-4 text-[#8A7F99] transition-transform ${showChangePassword ? 'rotate-90' : ''}`} />
                                </button>

                                {showChangePassword && (
                                    <form onSubmit={handleUpdatePassword} className="space-y-2.5 pt-2 border-t border-slate-100">
                                        <div className="flex justify-end">
                                            <button
                                                type="button"
                                                onClick={handleGenerateStrongPassword}
                                                className="inline-flex items-center space-x-1 text-[10px] font-semibold text-[#7C3AED] bg-purple-50 px-2.5 py-1 rounded-full"
                                            >
                                                <KeyRound className="w-2.5 h-2.5" />
                                                <span>Auto-generate</span>
                                            </button>
                                        </div>
                                        <div className="relative flex items-center">
                                            <input
                                                type={showCurrentPw ? 'text' : 'password'}
                                                autoComplete="current-password"
                                                required
                                                value={passwordForm.data.current_password}
                                                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                                placeholder="Current password"
                                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                                            />
                                            <button type="button" onClick={() => setShowCurrentPw(!showCurrentPw)} className="absolute right-3 text-slate-400">
                                                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        {passwordForm.errors.current_password && <p className="text-[11px] text-rose-600">{passwordForm.errors.current_password}</p>}

                                        <div className="relative flex items-center">
                                            <input
                                                type={showNewPw ? 'text' : 'password'}
                                                autoComplete="new-password"
                                                required
                                                value={passwordForm.data.password}
                                                onChange={(e) => passwordForm.setData('password', e.target.value)}
                                                placeholder="New password (min 8 characters)"
                                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                                            />
                                            <button type="button" onClick={() => setShowNewPw(!showNewPw)} className="absolute right-3 text-slate-400">
                                                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                        {passwordForm.errors.password && <p className="text-[11px] text-rose-600">{passwordForm.errors.password}</p>}

                                        <div className="relative flex items-center">
                                            <input
                                                type={showConfirmPw ? 'text' : 'password'}
                                                autoComplete="new-password"
                                                required
                                                value={passwordForm.data.password_confirmation}
                                                onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                                placeholder="Confirm new password"
                                                className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                                            />
                                            <button type="button" onClick={() => setShowConfirmPw(!showConfirmPw)} className="absolute right-3 text-slate-400">
                                                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={passwordForm.processing}
                                            className="w-full py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold"
                                        >
                                            {passwordForm.processing ? 'Updating...' : 'Update Password'}
                                        </button>
                                    </form>
                                )}
                            </div>

                            {/* 7B. Two-Factor Authentication */}
                            <div className="p-4 flex items-center justify-between gap-3">
                                <div className="flex items-center space-x-3">
                                    <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                        <ShieldCheck className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-[#2D2638]">Two-Factor Authentication</p>
                                        <p className="text-[10.5px] text-[#7A6F8A]">Add an extra layer of security</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={Boolean(user?.two_factor_enabled)}
                                    onClick={handleToggleTwoFactor}
                                    className={`w-11 h-6 rounded-full transition-colors p-0.5 flex items-center shrink-0 ${
                                        user?.two_factor_enabled ? 'bg-[#7C3AED] justify-end' : 'bg-slate-200 justify-start'
                                    }`}
                                >
                                    <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                                </button>
                            </div>

                            {/* 7C. 4-Digit Quick-Lock PIN */}
                            <div className="p-4 space-y-3">
                                <button
                                    type="button"
                                    onClick={() => setShowPinPanel((prev) => !prev)}
                                    className="w-full flex items-center justify-between text-left"
                                >
                                    <div className="flex items-center space-x-3">
                                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                            <KeyRound className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#2D2638]">4-Digit Quick-Lock PIN</p>
                                            <p className="text-[10.5px] text-[#7A6F8A]">
                                                {stats.has_pin || user?.has_pin ? 'PIN Active' : 'Optional discreet screen lock'}
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight className={`w-4 h-4 text-[#8A7F99] transition-transform ${showPinPanel ? 'rotate-90' : ''}`} />
                                </button>

                                {showPinPanel && (
                                    <div className="pt-2 border-t border-slate-100 space-y-2">
                                        <form onSubmit={handleSetPin} className="flex items-center space-x-2">
                                            <input
                                                type="password"
                                                inputMode="numeric"
                                                maxLength={4}
                                                value={pinForm.data.pin}
                                                onChange={(e) => pinForm.setData('pin', e.target.value.replace(/\D/g, '').slice(0, 4))}
                                                placeholder="••••"
                                                className="w-28 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-center font-mono tracking-[0.35em] font-bold"
                                                required
                                            />
                                            <button
                                                type="submit"
                                                disabled={pinForm.processing || pinForm.data.pin.length !== 4}
                                                className="flex-1 py-2.5 bg-[#7C3AED] text-white font-bold rounded-xl text-xs disabled:opacity-40"
                                            >
                                                {stats.has_pin || user?.has_pin ? 'Update PIN' : 'Enable PIN'}
                                            </button>
                                        </form>
                                        {(stats.has_pin || user?.has_pin) && (
                                            <Link
                                                href={route('profile.pin')}
                                                method="post"
                                                data={{ remove_pin: true }}
                                                as="button"
                                                className="text-[11px] font-semibold text-rose-600 hover:underline"
                                            >
                                                Turn off 4-digit PIN lock
                                            </Link>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* 7D. Login Activity */}
                            <div className="p-4 space-y-3">
                                <button
                                    type="button"
                                    onClick={() => setShowLoginActivity((prev) => !prev)}
                                    className="w-full flex items-center justify-between text-left"
                                >
                                    <div className="flex items-center space-x-3">
                                        <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                            <Smartphone className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-[#2D2638]">Login Activity</p>
                                            <p className="text-[10.5px] text-[#7A6F8A]">View recent logins</p>
                                        </div>
                                    </div>
                                    <ChevronRight className={`w-4 h-4 text-[#8A7F99] transition-transform ${showLoginActivity ? 'rotate-90' : ''}`} />
                                </button>

                                {showLoginActivity && (
                                    <div className="pt-2 border-t border-slate-100 space-y-2">
                                        {loginActivity.map((item, idx) => (
                                            <div key={idx} className="p-3 rounded-xl bg-slate-50 flex items-center justify-between">
                                                <div>
                                                    <p className="text-xs font-bold text-[#2D2638]">{item.device}</p>
                                                    <p className="text-[10.5px] text-[#7A6F8A]">{item.location} · {item.ip}</p>
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                                    {item.last_active}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ========================================================= */}
                {/* FLOW 8: APPEARANCE SETTINGS (Theme, Font Size, Language)  */}
                {/* ========================================================= */}
                {activeView === 'appearance' && (
                    <div className="bg-white/90 backdrop-blur-xl rounded-[24px] p-5 border border-white shadow-2xs space-y-5 animate-fadeIn">
                        {/* Theme Mode */}
                        <div className="space-y-2">
                            <span className="text-xs font-bold text-[#2D2638] block">Theme Mode</span>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'light', label: 'Light', icon: Sun },
                                    { id: 'dark', label: 'Dark', icon: Moon },
                                    { id: 'system', label: 'System', icon: Monitor },
                                ].map((mode) => {
                                    const Icon = mode.icon;
                                    const active = appearanceForm.data.theme === mode.id;
                                    return (
                                        <button
                                            key={mode.id}
                                            type="button"
                                            onClick={() => {
                                                const next = { ...appearanceForm.data, theme: mode.id };
                                                appearanceForm.setData('theme', mode.id);
                                                handleSaveAppearance(next);
                                            }}
                                            className={`py-3.5 px-2 rounded-2xl border flex flex-col items-center space-y-1.5 transition ${
                                                active
                                                    ? 'border-[#7C3AED] bg-purple-50/70 text-[#7C3AED] font-bold'
                                                    : 'border-slate-200 bg-slate-50 text-[#5E546B] font-medium'
                                            }`}
                                        >
                                            <Icon className="w-5 h-5" />
                                            <span className="text-xs">{mode.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Font Size */}
                        <div className="space-y-2">
                            <span className="text-xs font-bold text-[#2D2638] block">Font Size</span>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'small', label: 'Small' },
                                    { id: 'medium', label: 'Medium' },
                                    { id: 'large', label: 'Large' },
                                ].map((sz) => {
                                    const active = appearanceForm.data.font_size === sz.id;
                                    return (
                                        <button
                                            key={sz.id}
                                            type="button"
                                            onClick={() => {
                                                const next = { ...appearanceForm.data, font_size: sz.id };
                                                appearanceForm.setData('font_size', sz.id);
                                                handleSaveAppearance(next);
                                            }}
                                            className={`py-2.5 px-2 rounded-xl border text-xs transition ${
                                                active
                                                    ? 'border-[#7C3AED] bg-purple-50 text-[#7C3AED] font-bold'
                                                    : 'border-slate-200 bg-slate-50 text-[#5E546B] font-medium'
                                            }`}
                                        >
                                            {sz.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Language */}
                        <div className="space-y-2 pt-2 border-t border-slate-100">
                            <span className="text-xs font-bold text-[#2D2638] block">App Language</span>
                            <div className="flex flex-wrap gap-1.5">
                                {languages.map((lang) => {
                                    const active = appearanceForm.data.preferred_language === lang.code;
                                    return (
                                        <button
                                            key={lang.code}
                                            type="button"
                                            onClick={() => {
                                                const next = { ...appearanceForm.data, preferred_language: lang.code };
                                                appearanceForm.setData('preferred_language', lang.code);
                                                handleSaveAppearance(next);
                                            }}
                                            className={`px-3 py-1.5 rounded-full text-xs transition ${
                                                active
                                                    ? 'bg-[#7C3AED] text-white font-semibold'
                                                    : 'bg-slate-100 text-[#5E546B] font-medium'
                                            }`}
                                        >
                                            {lang.localName}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </MobileAppLayout>
    );
}
