import React, { useState, useEffect } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    Home,
    Calendar,
    BookOpen,
    Sparkles,
    MapPin,
    Users,
    Shield,
    Menu,
    X,
    Heart,
    PhoneCall,
    Bell,
    Settings,
    LogOut,
    CheckCircle2,
    ChevronRight,
    ChevronLeft,
    Wifi,
    BatteryMedium,
    ArrowLeft,
    Globe,
    Moon,
    Building,
    Stethoscope,
    HeartHandshake,
    ShieldCheck,
    FileBarChart2,
    GraduationCap,
    BriefcaseMedical,
    Phone,
    MessageCircle,
} from 'lucide-react';
import { useTranslation } from '@/i18n/LanguageContext';
import { LunaFloralBackdrop } from '@/Components/LunaSideDrawer';
import {
    enablePushNotifications,
    isPushSupported,
    showServiceWorkerNotification,
    syncAppBadgeAndNotifications,
    syncExistingPushSubscription,
} from '@/utils/pushNotifications';

export default function MobileAppLayout({
    children,
    title = 'Mwezi',
    subtitle = '',
    showNav = true,
    hideHeader = false,
    actionButton = null,
    fullHeight = false,
    backUrl = null,
}) {
    const { auth } = usePage().props;
    const user = auth?.user;
    const familyConnectUnreadCount = Number(auth?.familyConnectUnreadCount ?? 0);
    const isTier1 = Boolean(auth?.tierPolicy?.is_tier_1);
    const canViewSponsor = auth?.tierPolicy?.can_view_sponsor_portal ?? true;
    const canUsePersonalTracker = auth?.tierPolicy?.can_use_personal_tracker ?? true;
    const canViewSharedTracker = Boolean(auth?.tierPolicy?.can_view_shared_tracker);
    const sharedTrackerLabel = auth?.tierPolicy?.shared_tracker_label || "Child's / Partner's Tracker";
    const currentUrl = typeof window !== 'undefined' ? window.location.pathname : '';
    const { locale, setLocale, t, languages } = useTranslation();

    // Quick Exit / Discreet Shield Mode State
    const [discreetMode, setDiscreetMode] = useState(false);
    const [showPinModal, setShowPinModal] = useState(false);
    const [pinInput, setPinInput] = useState('');
    const [pinError, setPinError] = useState('');
    const [isVerifyingPin, setIsVerifyingPin] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [showEmergencyModal, setShowEmergencyModal] = useState(false);
    const [showLangMenu, setShowLangMenu] = useState(false);
    const [currentTime, setCurrentTime] = useState('09:41');
    const [quizAnswer, setQuizAnswer] = useState(null);
    const [liveConnectUnread, setLiveConnectUnread] = useState(familyConnectUnreadCount);
    const [liveToast, setLiveToast] = useState(null);
    const [devicePushState, setDevicePushState] = useState('checking');
    const [pushGranted, setPushGranted] = useState(() => {
        if (typeof window === 'undefined' || !('Notification' in window)) return true;
        return Notification.permission === 'granted';
    });

    useEffect(() => {
        setLiveConnectUnread(familyConnectUnreadCount);
    }, [familyConnectUnreadCount]);

    // Keep the installed PWA Home Screen number badge & OS notification tray synced with unread count
    useEffect(() => {
        if (!user?.id) return;
        syncAppBadgeAndNotifications(liveConnectUnread);

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                syncAppBadgeAndNotifications(liveConnectUnread);
            }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }, [user?.id, liveConnectUnread]);

    // Auto-sync closed-app Web Push subscription & detect iOS user-gesture requirement
    useEffect(() => {
        if (!user?.id) return;
        let active = true;
        syncExistingPushSubscription(user.id, false, auth?.vapidPublicKey).then((state) => {
            if (!active) return;
            setDevicePushState(state);
            setPushGranted(state === 'subscribed');
        });
        return () => {
            active = false;
        };
    }, [user?.id, auth?.vapidPublicKey]);

    // Global Live Notification Heartbeat (Unread badges + In-App Toast + Service Worker Push Alert)
    useEffect(() => {
        if (!user) return;
        let cancelled = false;

        const pollHeartbeat = async () => {
            if (cancelled || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
                return;
            }
            try {
                const res = await fetch('/notifications/heartbeat', {
                    headers: {
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                });
                if (!res.ok || cancelled) return;
                const data = await res.json();
                if (cancelled) return;

                if (typeof data.unread_connect_count === 'number') {
                    setLiveConnectUnread(data.unread_connect_count);
                    syncAppBadgeAndNotifications(data.unread_connect_count);
                }

                // If browser permission is granted but server lacks PushSubscription, sync or prompt 1-tap gesture
                if (
                    !data.has_push_subscription &&
                    typeof Notification !== 'undefined' &&
                    Notification.permission === 'granted'
                ) {
                    const state = await syncExistingPushSubscription(user.id, true, auth?.vapidPublicKey);
                    if (!cancelled) {
                        setDevicePushState(state);
                        setPushGranted(state === 'subscribed');
                    }
                }

                if (Array.isArray(data.notifications) && data.notifications.length > 0) {
                    const latest = data.notifications[data.notifications.length - 1];
                    setLiveToast(latest);
                    if (!data.has_push_subscription) {
                        showServiceWorkerNotification(latest);
                    }
                    setTimeout(() => {
                        setLiveToast((curr) => (curr?.id === latest.id ? null : curr));
                    }, 5500);
                }
            } catch {
                // ignore offline errors
            }
        };

        const interval = setInterval(pollHeartbeat, 7500);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [user?.id, auth?.vapidPublicKey]);

    // Update digital clock for native status bar
    useEffect(() => {
        const updateClock = () => {
            const now = new Date();
            const hours = String(now.getHours()).padStart(2, '0');
            const minutes = String(now.getMinutes()).padStart(2, '0');
            setCurrentTime(`${hours}:${minutes}`);
        };
        updateClock();
        const timer = setInterval(updateClock, 30000);
        return () => clearInterval(timer);
    }, []);

    const requestExitDiscreetMode = () => {
        if (user?.has_pin) {
            setShowPinModal(true);
            setPinInput('');
            setPinError('');
        } else {
            setDiscreetMode(false);
        }
    };

    // Escape key for quick exit
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (discreetMode) {
                    requestExitDiscreetMode();
                } else {
                    setDiscreetMode(true);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [discreetMode, user]);

    // 3-Minute Inactivity Auto-Lock into Discreet Study Mode
    useEffect(() => {
        if (!user || (!user.discreet_mode_enabled && !user.has_pin)) {
            return;
        }

        let timeoutId;
        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                setDiscreetMode(true);
            }, 3 * 60 * 1000); // 3 minutes of inactivity
        };

        const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
        activityEvents.forEach(evt => window.addEventListener(evt, resetTimer, { passive: true }));
        resetTimer();

        return () => {
            clearTimeout(timeoutId);
            activityEvents.forEach(evt => window.removeEventListener(evt, resetTimer));
        };
    }, [user]);

    const handleVerifyPin = async (e) => {
        e?.preventDefault();
        if (pinInput.length !== 4) {
            setPinError('Please enter the 4-digit code.');
            return;
        }
        setIsVerifyingPin(true);
        setPinError('');
        try {
            const res = await (window.axios ? window.axios.post('/profile/verify-pin', { pin: pinInput }) : fetch('/profile/verify-pin', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''
                },
                body: JSON.stringify({ pin: pinInput })
            }).then(r => r.json()));

            const data = res.data || res;
            if (data.valid) {
                setShowPinModal(false);
                setPinInput('');
                setPinError('');
                setDiscreetMode(false);
            } else {
                setPinError(data.message || 'Incorrect code. Access denied.');
            }
        } catch (err) {
            setPinError(err.response?.data?.message || 'Incorrect code. Access denied.');
        } finally {
            setIsVerifyingPin(false);
        }
    };

    const role = user?.role || 'primary_user';
    const isPartner = role === 'community_partner';
    const isReviewer = role === 'health_reviewer';
    const isSponsor = role === 'donor_sponsor';
    const isAdmin = role === 'admin';
    const isTrustedContact = role === 'trusted_contact';
    const canCreateLearningContent = Boolean(auth?.tierPolicy?.can_create_learning_content);
    const educatorDrawerItem = !isTier1 || canCreateLearningContent
        ? {
            name: canCreateLearningContent ? 'Educator Studio' : 'Become an Educator',
            href: '/educator',
            icon: GraduationCap,
        }
        : null;

    const trackerNavItem = canUsePersonalTracker
        ? { name: t('nav_track', 'Track'), href: '/cycle', icon: Calendar, match: '/cycle' }
        : canViewSharedTracker
            ? {
                name: sharedTrackerLabel.includes('Child')
                    ? "Child's"
                    : sharedTrackerLabel.includes('Partner')
                        ? "Partner's"
                        : 'Tracker',
                href: '/trusted-circle/companion',
                icon: Calendar,
                match: '/trusted-circle/companion',
            }
            : null;

    const trackerDrawerItem = canUsePersonalTracker
        ? { name: t('drawer_cycle', 'Cycle Tracker & Logs'), href: '/cycle', icon: Calendar }
        : canViewSharedTracker
            ? { name: sharedTrackerLabel, href: '/trusted-circle/companion', icon: Calendar }
            : null;

    const getNavItems = () => {
        if (isPartner) {
            return [
                { name: 'Home', href: '/portal/partner', icon: Home, match: '/portal/partner', exact: true },
                { name: 'Supplies', href: '/portal/partner/supplies', icon: Heart, match: '/portal/partner/supplies' },
                { name: 'Stock', href: '/portal/partner/stock', icon: CheckCircle2, match: '/portal/partner/stock' },
                { name: 'Hub', href: '/portal/partner/hub', icon: Building, match: '/portal/partner/hub' },
                { name: 'Profile', href: '/profile', icon: Settings, match: '/profile' },
            ];
        }

        if (isReviewer) {
            const perms = auth?.tierPolicy?.portal_permissions || [];
            const canReview = perms.includes('review_approve_content');
            const canCare = perms.includes('manage_clinical_care');
            const canStudio = perms.includes('create_courses') || perms.includes('manage_luna_knowledge');

            return [
                { name: 'Home', href: '/portal/reviewer', icon: Home, match: '/portal/reviewer', exact: true },
                ...(canReview ? [{ name: 'Review', href: '/portal/reviewer/queue', icon: ShieldCheck, match: '/portal/reviewer/queue' }] : []),
                ...(canCare ? [{ name: 'Care', href: '/portal/reviewer/care', icon: Stethoscope, match: '/portal/reviewer/care' }] : []),
                ...(canStudio ? [{ name: 'E-Studio', href: '/portal/reviewer/estudio', icon: Sparkles, match: '/portal/reviewer/estudio' }] : []),
                ...(!canReview && !canCare && !canStudio ? [{ name: 'Learn', href: '/learn', icon: BookOpen, match: '/learn' }] : []),
                { name: 'Profile', href: '/profile', icon: Settings, match: '/profile' },
            ];
        }

        if (isSponsor) {
            return [
                { name: t('nav_home', 'Home'), href: '/dashboard', icon: Home, match: '/dashboard' },
                { name: 'Sponsor', href: '/support/sponsor', icon: Heart, match: '/support/sponsor' },
                { name: 'Hub Map', href: '/support/map', icon: MapPin, match: '/support/map' },
                ...(trackerNavItem ? [trackerNavItem] : []),
                { name: 'Profile', href: '/profile', icon: Settings, match: '/profile' },
            ];
        }

        if (isAdmin) {
            return [
                { name: 'Home', href: '/portal/admin', icon: Home, match: '/portal/admin', exact: true },
                { name: 'Partners', href: '/portal/admin/partners', icon: Building, match: '/portal/admin/partners' },
                { name: 'Review', href: '/portal/admin/review', icon: ShieldCheck, match: '/portal/admin/review' },
                { name: 'Report', href: '/portal/admin/reports', icon: FileBarChart2, match: '/portal/admin/reports' },
                { name: 'Profile', href: '/profile', icon: Settings, match: '/profile' },
            ];
        }

        if (isTrustedContact) {
            return [
                { name: t('nav_home', 'Home'), href: '/dashboard', icon: Home, match: '/dashboard', exact: true },
                { name: t('nav_learn', 'Learn'), href: '/learn', icon: BookOpen, match: '/learn' },
                {
                    name: 'Connect',
                    href: '/family-connect',
                    icon: MessageCircle,
                    match: '/family-connect',
                    badge: liveConnectUnread,
                },
                { name: t('nav_community', 'Community'), href: '/community', icon: Users, match: '/community' },
                { name: 'Manage', href: '/trusted-circle/companion', icon: HeartHandshake, match: '/trusted-circle' },
            ];
        }

        return [
            { name: t('nav_home', 'Home'), href: '/dashboard', icon: Home, match: '/dashboard' },
            ...(trackerNavItem ? [trackerNavItem] : []),
            { name: t('nav_learn', 'Learn'), href: '/learn', icon: BookOpen, match: '/learn' },
            { name: t('nav_luna', 'Luna AI'), href: '/luna', icon: Sparkles, match: '/luna' },
            ...(!isTier1
                ? [{ name: t('nav_community', 'Community'), href: '/community', icon: Users, match: '/community' }]
                : [{ name: t('nav_support', 'Support'), href: '/support', icon: MapPin, match: '/support' }]),
        ];
    };

    const getDrawerSections = () => {
        if (isPartner) {
            const partnerPerms = auth?.tierPolicy?.portal_permissions || [];
            return [
                {
                    title: 'Main',
                    items: [
                        { name: 'Hub Overview', href: '/portal/partner', icon: Home, exact: true },
                        { name: 'Supplies & Drop-Offs', href: '/portal/partner/supplies', icon: Heart },
                        { name: 'Stock & Product Catalog', href: '/portal/partner/stock', icon: CheckCircle2 },
                        { name: 'Hub Details, MOUs & Exports', href: '/portal/partner/hub', icon: Building },
                    ],
                },
                {
                    title: 'Tools & Account',
                    items: [
                        ...(partnerPerms.includes('create_courses') ? [{ name: 'E-Studio · Course Creator', href: '/educator', icon: Sparkles }] : []),
                        { name: t('drawer_community', 'Community'), href: '/community', icon: Users },
                        { name: t('drawer_map', 'Support Orgs Map'), href: '/support/map', icon: MapPin },
                        { name: t('drawer_profile', 'Profile & Privacy Settings'), href: '/profile', icon: Settings },
                    ],
                },
            ];
        }

        if (isReviewer) {
            const perms = auth?.tierPolicy?.portal_permissions || [];
            return [
                {
                    title: 'Main',
                    items: [
                        { name: 'Specialist Overview', href: '/portal/reviewer', icon: Home, exact: true },
                        ...(perms.includes('review_approve_content') ? [{ name: 'Medical Review Queue', href: '/portal/reviewer/queue', icon: ShieldCheck }] : []),
                        ...(perms.includes('manage_clinical_care') ? [{ name: 'Clinical Care & Referrals', href: '/portal/reviewer/care', icon: Stethoscope }] : []),
                        ...((perms.includes('create_courses') || perms.includes('manage_luna_knowledge')) ? [{ name: 'E-Studio & Luna AI', href: '/portal/reviewer/estudio', icon: Sparkles }] : []),
                    ],
                },
                {
                    title: 'Learn & Account',
                    items: [
                        { name: t('drawer_learn', 'Learn Hub & Guides'), href: '/learn', icon: BookOpen },
                        { name: t('drawer_community', 'Community'), href: '/community', icon: Users },
                        { name: t('drawer_myths', 'Busting Myths vs Facts'), href: '/learn/myths-facts', icon: CheckCircle2 },
                        { name: t('drawer_profile', 'Profile & Privacy Settings'), href: '/profile', icon: Settings },
                    ],
                },
            ];
        }

        if (isSponsor) {
            return [
                {
                    title: 'Main',
                    items: [
                        { name: t('drawer_home', 'Home Dashboard'), href: '/dashboard', icon: Home, exact: true },
                        { name: t('drawer_community', 'Community'), href: '/community', icon: Users },
                        { name: t('drawer_sponsor', 'Sponsor a Girl'), href: '/support/sponsor', icon: Heart },
                        { name: t('nav_support', 'Support Hub'), href: '/support', icon: HeartHandshake },
                        { name: t('drawer_map', 'Find Pad Hubs & Clinics'), href: '/support/map', icon: MapPin },
                        ...(trackerDrawerItem ? [trackerDrawerItem] : []),
                    ],
                },
                {
                    title: 'Account',
                    items: [
                        { name: t('drawer_profile', 'Profile & Privacy Settings'), href: '/profile', icon: Settings },
                    ],
                },
            ];
        }

        if (isAdmin) {
            return [
                {
                    title: 'Governance',
                    items: [
                        { name: 'Admin Overview', href: '/portal/admin', icon: Home, exact: true },
                        { name: 'User Management', href: '/portal/admin/users', icon: Users },
                        { name: 'Partners · MOUs & Comms', href: '/portal/admin/partners', icon: Building },
                        { name: 'Review · Approve & E-Studio', href: '/portal/admin/review', icon: ShieldCheck },
                        { name: 'Report · Rules & Docs', href: '/portal/admin/reports', icon: FileBarChart2 },
                    ],
                },
                {
                    title: 'Platform',
                    items: [
                        { name: 'E-Studio (Educator)', href: '/educator', icon: GraduationCap },
                        { name: t('drawer_learn', 'Learn Hub & Guides'), href: '/learn', icon: BookOpen },
                        { name: t('drawer_community', 'Community'), href: '/community', icon: Users },
                        { name: t('drawer_map', 'Support Orgs Map'), href: '/support/map', icon: MapPin },
                        { name: t('drawer_profile', 'Profile & Password Settings'), href: '/profile', icon: Settings },
                    ],
                },
            ];
        }

        return [
            {
                title: 'Main',
                items: [
                    { name: t('drawer_home', 'Home Dashboard'), href: '/dashboard', icon: Home, exact: true },
                    ...(trackerDrawerItem ? [trackerDrawerItem] : []),
                    ...(isTrustedContact
                        ? [
                            { name: 'Family Connect & Check-Ins', href: '/family-connect', icon: MessageCircle, badge: liveConnectUnread },
                            { name: 'Manage Children & Sharing', href: '/trusted-circle/companion', icon: HeartHandshake },
                        ]
                        : [
                            { name: 'Family Connect & Support', href: '/family-connect', icon: MessageCircle, badge: liveConnectUnread },
                        ]),
                ],
            },
            {
                title: 'Learn & Connect',
                items: [
                    { name: t('drawer_learn', 'Learn Hub & Guides'), href: '/learn', icon: BookOpen },
                    ...(educatorDrawerItem ? [educatorDrawerItem] : []),
                    { name: t('drawer_myths', 'Busting Myths vs Facts'), href: '/learn/myths-facts', icon: CheckCircle2 },
                    { name: t('drawer_luna', 'Ask Luna AI Assistant'), href: '/luna', icon: Sparkles },
                    ...(!isTier1 ? [{ name: t('drawer_community', 'Community'), href: '/community', icon: Users }] : []),
                ],
            },
            {
                title: 'Support',
                items: [
                    { name: t('nav_support', 'Support Hub'), href: '/support', icon: HeartHandshake },
                    { name: t('drawer_emergency', 'Emergency Supplies'), href: '/support/request', icon: BriefcaseMedical },
                    { name: t('drawer_map', 'Find Pad Hubs & Clinics'), href: '/support/map', icon: MapPin },
                    ...(canViewSponsor ? [{ name: t('drawer_sponsor', 'Sponsor a Girl'), href: '/support/sponsor', icon: Heart }] : []),
                    { name: t('drawer_circle', 'Trusted Family Circle'), href: '/trusted-circle', icon: Users },
                    { name: t('drawer_profile', 'Profile & Privacy Settings'), href: '/profile', icon: Settings },
                ],
            },
        ];
    };

    const navItems = getNavItems();
    const drawerSections = getDrawerSections();

    return (
        <div className="relative min-h-app-screen w-full overflow-hidden bg-[#F8EAE6] flex items-center justify-center p-0 xl:py-6 xl:px-4 font-sans selection:bg-purple-200/60 selection:text-[#2D2638]">

            {/* Ambient Soft Pastel Mesh Background */}
            <div className="mwezi-ambient-mesh pointer-events-none fixed inset-0 overflow-hidden">
                <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#FADCD3] opacity-90 blur-3xl" />
                <div className="absolute top-1/4 -right-28 h-[460px] w-[460px] rounded-full bg-[#D8C2FA] opacity-75 blur-3xl" />
                <div className="absolute -bottom-32 left-1/4 h-[440px] w-[440px] rounded-full bg-[#F3D2E5] opacity-85 blur-3xl" />
                <div className="absolute bottom-10 right-10 h-[300px] w-[300px] rounded-full bg-[#E5D4FC] opacity-70 blur-3xl" />
            </div>

            {/* FROSTED GLASS APP SHELL (Full-view edge-to-edge on all phones & tablets, centered frame on desktop) */}
            <div className="mwezi-app-shell relative z-10 w-full xl:max-w-[440px] h-app-screen xl:h-[860px] xl:max-h-[92dvh] bg-white/50 backdrop-blur-2xl rounded-none xl:rounded-[36px] shadow-none xl:shadow-[0_24px_60px_-15px_rgba(92,71,112,0.16)] border-0 xl:border xl:border-white/80 flex flex-col overflow-hidden [transform:translateZ(0)]">
                {!discreetMode && <LunaFloralBackdrop />}

                {discreetMode ? (
                    /* DISCREET STUDY MODE SCREEN (Fully fits inside phone mockup, authentic school revision) */
                    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 text-slate-800 overflow-hidden font-sans">
                        {/* Study App Top Bar */}
                        <div className="bg-emerald-800 text-white px-4 pb-2.5 safe-top flex items-center justify-between shadow-xs shrink-0">
                            <div className="flex items-center space-x-2">
                                <div className="w-7 h-7 rounded-lg bg-emerald-700 flex items-center justify-center text-white">
                                    <BookOpen className="w-4 h-4" />
                                </div>
                                <div>
                                    <h2 className="font-bold text-xs leading-none">ECZ Revision Hub</h2>
                                    <span className="text-[10px] text-emerald-200">Grade 11 Biology • Unit 4</span>
                                </div>
                            </div>

                            <button
                                onClick={requestExitDiscreetMode}
                                className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700/80 hover:bg-emerald-700 active:scale-95 text-emerald-100 hover:text-white rounded-lg transition flex items-center space-x-1"
                                title="Exit study notes (ESC)"
                            >
                                <ArrowLeft className="w-3 h-3" />
                                <span>Exit Notes</span>
                            </button>
                        </div>

                        {/* Study Content Body */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 hide-scrollbar">
                            {/* Subject Banner */}
                            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider">
                                    Syllabus Topic 4.2
                                </span>
                                <h1 className="font-bold text-sm text-slate-900 mt-1">
                                    Plant Respiration & Photosynthesis
                                </h1>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Term 2 Exam Preparation • Ministry of General Education Zambia
                                </p>
                            </div>

                            {/* Core Notes */}
                            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5 text-xs text-slate-700 leading-relaxed">
                                <h3 className="font-bold text-xs text-slate-900 border-b border-slate-100 pb-1 flex items-center space-x-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                    <span>Key Examination Concepts</span>
                                </h3>

                                <p>
                                    <strong className="text-slate-900">1. Chloroplast Structure:</strong> Chloroplasts contain chlorophyll pigments situated within thylakoid membranes where light-dependent reactions take place.
                                </p>

                                <p>
                                    <strong className="text-slate-900">2. Calvin Cycle (Dark Reactions):</strong> Carbon dioxide (CO₂) is fixed into 3-carbon sugars in the stroma using ATP and NADPH generated during the light phase.
                                </p>

                                <p>
                                    <strong className="text-slate-900">3. Gas Exchange & Stomata:</strong> Specialized guard cells regulate transpiration and carbon dioxide intake while guarding against excessive water loss in arid environments.
                                </p>
                            </div>

                            {/* Chemical Formula Callout */}
                            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3 text-xs">
                                <span className="text-[10px] uppercase font-bold text-emerald-800 tracking-wider block mb-1">
                                    Balanced Photosynthesis Equation
                                </span>
                                <div className="font-mono text-[11px] font-bold text-emerald-950 bg-white/80 p-2 rounded-xl text-center border border-emerald-200/60 shadow-2xs">
                                    6CO₂ + 6H₂O + Light Energy ➔ C₆H₁₂O₆ + 6O₂
                                </div>
                            </div>

                            {/* Interactive Revision Quiz */}
                            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        Quick Check Question
                                    </span>
                                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                        ECZ Past Paper
                                    </span>
                                </div>
                                <p className="text-xs font-bold text-slate-800">
                                    Which organelle is the primary site of aerobic cellular respiration in plant cells?
                                </p>
                                <div className="space-y-1.5 pt-1">
                                    {[
                                        { id: 'A', text: 'Ribosome' },
                                        { id: 'B', text: 'Mitochondrion (Site of ATP synthesis)', correct: true },
                                        { id: 'C', text: 'Golgi Apparatus' },
                                        { id: 'D', text: 'Endoplasmic Reticulum' }
                                    ].map((opt) => (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => setQuizAnswer(opt.id)}
                                            className={`w-full text-left p-2.5 rounded-xl text-xs font-medium transition flex items-center justify-between border ${
                                                quizAnswer === opt.id
                                                    ? opt.correct
                                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold'
                                                        : 'bg-rose-50 border-rose-300 text-rose-900'
                                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                            }`}
                                        >
                                            <span><strong className="mr-1.5">{opt.id}.</strong> {opt.text}</span>
                                            {quizAnswer === opt.id && (
                                                <span className={`text-[10px] font-bold ${opt.correct ? 'text-emerald-700' : 'text-rose-600'}`}>
                                                    {opt.correct ? '✓ Correct' : '✕ Try Again'}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Assignment Box */}
                            <div className="p-3 bg-slate-100 rounded-2xl border border-slate-200 text-xs text-slate-700 flex items-start space-x-2.5">
                                <div className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                                    !
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-slate-500 block">Weekly Assignment</span>
                                    <span>Complete revision questions 4.1 to 4.5 in textbook Chapter 4 by Friday 17:00.</span>
                                </div>
                            </div>

                            <div className="text-center pt-2 pb-1">
                                <span className="text-[10px] text-slate-400">Class notes saved locally • Offline ready • Press ESC to return</span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* 2. MINIMAL FROSTED TOP BAR */}
                        {!hideHeader && (
                        <header className="bg-white/60 backdrop-blur-xl px-4 pb-3 safe-top border-b border-white/75 flex items-center justify-between sticky top-0 z-40 shrink-0 gap-2">
                            {/* Left: Back Button OR Brand Icon + Title */}
                            <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                                {backUrl ? (
                                    <Link
                                        href={backUrl}
                                        className="w-8 h-8 rounded-full bg-white/75 hover:bg-white border border-white text-[#5E546B] hover:text-[#2D2638] flex items-center justify-center shrink-0 transition active:scale-90"
                                        aria-label="Back"
                                    >
                                        <ChevronLeft className="w-5 h-5" />
                                    </Link>
                                ) : (
                                    <Link href="/dashboard" className="w-8 h-8 rounded-full bg-gradient-to-tr from-rose-400 via-pink-400 to-purple-400 flex items-center justify-center text-white shrink-0 shadow-xs active:scale-95 transition">
                                        <Moon className="w-4 h-4 text-white fill-white/20" />
                                    </Link>
                                )}
                                <div className="min-w-0 flex-1">
                                    <span className="font-bold text-sm text-[#2D2638] tracking-tight leading-tight block truncate">
                                        {title}
                                    </span>
                                    {subtitle ? (
                                        <span className="text-[10px] text-[#6E637C] font-medium block truncate leading-tight">
                                            {subtitle}
                                        </span>
                                    ) : null}
                                </div>
                            </div>

                            {/* Right: Action Button, Parent Luna AI Quick Trigger, Quick Exit & Menu Trigger */}
                            <div className="flex items-center space-x-2 shrink-0">
                                {actionButton}

                                {isTrustedContact && (
                                    <Link
                                        href="/luna"
                                        title="Ask Luna AI Assistant"
                                        aria-label="Ask Luna AI Assistant"
                                        className={`w-10 h-10 rounded-full border border-white flex items-center justify-center shadow-2xs transition active:scale-90 ${
                                            currentUrl.startsWith('/luna')
                                                ? 'bg-[#7C3AED] text-white'
                                                : 'bg-white/80 hover:bg-white text-[#7C3AED]'
                                        }`}
                                    >
                                        <Sparkles className="w-4 h-4" />
                                    </Link>
                                )}

                                {/* Discreet Safety Mode Trigger */}
                                <button
                                    onClick={() => setDiscreetMode(true)}
                                    title="Discreet Mode / Quick Disguise (ESC)"
                                    className="w-10 h-10 rounded-full bg-white/80 hover:bg-white text-rose-500 border border-white flex items-center justify-center shadow-2xs transition active:scale-90"
                                    aria-label="Quick Exit"
                                >
                                    <Shield className="w-4 h-4" />
                                </button>

                                {/* Native Drawer Menu Trigger */}
                                <button
                                    onClick={() => setDrawerOpen(true)}
                                    aria-label="Open App Menu"
                                    className="w-10 h-10 rounded-full bg-white/80 hover:bg-white border border-white flex items-center justify-center text-[#3C334B] shadow-2xs transition active:scale-90"
                                >
                                    <Menu className="w-4 h-4" />
                                </button>
                            </div>
                        </header>
                        )}

                        {/* iOS / PWA 1-TAP CLOSED-APP PUSH ACTIVATION STRIP (Shown when OS permission is granted but WebKit needs 1 user tap to bind PushManager) */}
                        {user && devicePushState === 'needs_gesture' && !currentUrl.startsWith('/family-connect') && (
                            <div className="px-4 pt-2 z-40 shrink-0">
                                <div className="bg-[#F5EEFF] border border-purple-200 rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-2xs">
                                    <span className="text-[11px] font-medium text-[#2D2638] truncate">
                                        🔔 Tap once to activate closed-app alerts on this phone
                                    </span>
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const res = await enablePushNotifications(auth?.vapidPublicKey);
                                            if (res.ok) {
                                                setDevicePushState('subscribed');
                                                setPushGranted(true);
                                            }
                                        }}
                                        className="px-3 py-1 rounded-full bg-[#7C3AED] text-white text-[10.5px] font-bold shrink-0 active:scale-95 transition"
                                    >
                                        Activate
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* LIVE REALTIME IN-APP NOTIFICATION TOAST */}
                        {liveToast && !currentUrl.startsWith('/family-connect') && (
                            <div className="px-4 pt-2 z-50 shrink-0 animate-fadeIn">
                                <div className="bg-[#2D2638] text-white rounded-2xl px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5">
                                    <Link
                                        href={liveToast.url || '/family-connect'}
                                        onClick={() => setLiveToast(null)}
                                        className="flex items-center gap-2.5 min-w-0 flex-1"
                                    >
                                        <Bell className="w-4 h-4 text-purple-300 shrink-0" />
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-bold leading-tight truncate">{liveToast.title}</p>
                                            <p className="text-[10.5px] text-purple-100/90 truncate">{liveToast.body}</p>
                                        </div>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setLiveToast(null)}
                                        className="p-1 text-white/70 hover:text-white shrink-0"
                                        aria-label="Dismiss notification"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 3. NATIVE SCROLLABLE APP BODY (Smooth Page & Tab Transitions) */}
                        <main className={`flex-1 min-h-0 w-full min-w-0 overflow-x-hidden ${
                            fullHeight
                                ? hideHeader
                                    ? `flex flex-col overflow-hidden safe-top-tight ${showNav ? 'pb-safe-nav' : 'safe-bottom'}`
                                    : `flex flex-col overflow-hidden safe-x pt-2 ${showNav ? 'pb-safe-nav' : 'safe-bottom'}`
                                : `overflow-y-auto safe-x pt-4 hide-scrollbar ${showNav ? 'pb-safe-nav' : 'safe-bottom'}`
                        }`}>
                            <div key={currentUrl} className={fullHeight ? 'flex-1 min-h-0 flex flex-col mwezi-page-enter' : 'mwezi-page-enter'}>
                                {children}
                            </div>
                        </main>

                        {/* 4. MINIMAL FLOATING FROSTED TAB BAR (Curved-edge safe + 48x48px touch targets) */}
                        {showNav && (
                            <div className="absolute safe-bottom-nav inset-x-4 z-40 pointer-events-none">
                                <nav className="mwezi-bottom-nav pointer-events-auto max-w-lg mx-auto bg-white/80 backdrop-blur-2xl rounded-full px-1.5 py-1 flex items-center justify-around">
                                    {navItems.map((item) => {
                                        const Icon = item.icon;
                                        const isActive = item.exact
                                            ? currentUrl === item.match
                                            : (currentUrl === item.match || currentUrl.startsWith(item.match + '/'));

                                        return (
                                            <Link
                                                key={item.name}
                                                href={item.href}
                                                prefetch={['mount', 'hover']}
                                                cacheFor="15s"
                                                className={`min-w-[48px] min-h-[48px] flex flex-col items-center justify-center py-1 px-2 rounded-full transition-all duration-200 active:scale-90 ${isActive
                                                    ? 'text-[#2D2638] font-bold'
                                                    : 'text-[#7C718B] hover:text-[#2D2638] font-medium'
                                                    }`}
                                            >
                                                <div className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-all ${isActive ? 'bg-gradient-to-tr from-rose-100 to-purple-100 text-rose-600 shadow-2xs scale-105' : ''
                                                    }`}>
                                                    <Icon className={`w-4 h-4 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                                                    {Number(item.badge) > 0 && (
                                                        <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center leading-none shadow-xs">
                                                            {item.badge > 9 ? '9+' : item.badge}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[10px] tracking-tight mt-0.5 leading-none">
                                                    {item.name}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </nav>
                            </div>
                        )}
                    </>
                )}

            {/* SLIDE-IN CLEAN SECTIONED APP DRAWER */}
            {drawerOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center p-0 bg-[#2D2638]/35 backdrop-blur-sm animate-fadeIn overflow-hidden">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setDrawerOpen(false)}
                    />
                    <div className="relative w-full h-full bg-white px-5 safe-top safe-bottom flex flex-col z-10 overflow-hidden">
                        {/* Top Fixed: Clean User Header (Pink Circle Avatar + Name + Close X) */}
                        <div className="shrink-0 flex items-center justify-between pb-4 border-b border-slate-100">
                            <Link
                                href="/profile"
                                onClick={() => setDrawerOpen(false)}
                                className="flex items-center space-x-3.5 min-w-0"
                            >
                                {user?.avatar ? (
                                    <img
                                        src={`/storage/${user.avatar}`}
                                        alt={user?.name || 'Member'}
                                        className="w-11 h-11 rounded-full object-cover shrink-0"
                                    />
                                ) : (
                                    <div className="w-11 h-11 rounded-full bg-[#EC3B7C] flex items-center justify-center text-white font-bold text-lg shrink-0">
                                        {user?.name ? user.name.charAt(0).toUpperCase() : 'M'}
                                    </div>
                                )}
                                <h3 className="font-bold text-base text-[#1F182B] leading-tight truncate">
                                    {user?.name || t('drawer_title', 'Mwezi Member')}
                                </h3>
                            </Link>
                            <div className="flex items-center space-x-1.5 shrink-0">
                                {isTrustedContact && (
                                    <Link
                                        href="/luna"
                                        prefetch="hover"
                                        onClick={() => setDrawerOpen(false)}
                                        className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6D28D9] text-xs font-bold transition"
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Luna AI</span>
                                    </Link>
                                )}
                                {isPushSupported() && !pushGranted && (
                                    <button
                                        type="button"
                                        onClick={async () => {
                                            const r = await enablePushNotifications(auth?.vapidPublicKey);
                                            if (r.ok) {
                                                setPushGranted(true);
                                                setDevicePushState('subscribed');
                                            }
                                        }}
                                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition"
                                        title="Enable Push Notifications"
                                    >
                                        <Bell className="w-3.5 h-3.5" />
                                        <span>Alerts</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setDrawerOpen(false)}
                                    className="p-2 -mr-1 rounded-full hover:bg-slate-100 text-[#5E546B] transition"
                                    aria-label="Close Drawer"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {/* Middle Scrollable: Categorized Sections + 24/7 Crisis Helpline Card */}
                        <div className="flex-1 min-h-0 overflow-y-auto py-4 space-y-5 hide-scrollbar">
                            {drawerSections.map((section, sectionIdx) => (
                                <div
                                    key={section.title}
                                    className={sectionIdx > 0 ? 'pt-4 border-t border-slate-100' : ''}
                                >
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#6D667D] px-2 mb-2">
                                        {section.title}
                                    </p>
                                    <div className="space-y-1">
                                        {section.items.map((item) => {
                                            const Icon = item.icon;
                                            const isActive = item.exact
                                                ? currentUrl === item.href
                                                : (currentUrl === item.href || currentUrl.startsWith(item.href + '/'));

                                            return (
                                                <Link
                                                    key={item.name}
                                                    href={item.href}
                                                    prefetch="hover"
                                                    onClick={() => setDrawerOpen(false)}
                                                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-[15px] transition active:scale-[0.98] ${
                                                        isActive
                                                            ? 'bg-[#F2E8FF] text-[#6D28D9] font-semibold'
                                                            : 'text-[#241C33] font-medium hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <div className="flex items-center space-x-3.5 min-w-0">
                                                        <Icon
                                                            className={`w-5 h-5 shrink-0 ${
                                                                isActive ? 'text-[#6D28D9]' : 'text-[#3B3054]'
                                                            }`}
                                                            strokeWidth={1.8}
                                                        />
                                                        <span className="truncate">{item.name}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-2 shrink-0">
                                                        {Number(item.badge) > 0 && (
                                                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                                                                {item.badge > 9 ? '9+' : item.badge}
                                                            </span>
                                                        )}
                                                        <ChevronRight
                                                            className={`w-4 h-4 shrink-0 ${
                                                                isActive ? 'text-[#6D28D9]' : 'text-[#5E546B]'
                                                            }`}
                                                        />
                                                    </div>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}

                            {/* Inline 24/7 Crisis Helpline (Zambia) Card */}
                            <div className="rounded-2xl bg-[#FFF0F6] p-4 space-y-2.5">
                                <div className="flex items-center space-x-2">
                                    <Phone className="w-4 h-4 text-[#D81B60] fill-[#D81B60] shrink-0" />
                                    <span className="text-[13px] font-bold text-[#C81E5A]">
                                        {t('drawer_crisis_btn', '24/7 Crisis Helpline (Zambia)')}
                                    </span>
                                </div>

                                <div className="divide-y divide-pink-200/60">
                                    {[
                                        { title: 'Mental Health Support', org: 'Ministry of Health', tel: '116' },
                                        { title: 'Gender-Based Violence Help', org: 'Zambia Police Service', tel: '933' },
                                        { title: 'Reproductive Health Support', org: 'Family Health Division', tel: '992' },
                                    ].map((line) => (
                                        <div key={line.title} className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3">
                                            <div className="min-w-0">
                                                <p className="text-[13px] font-semibold text-[#241C33] leading-snug truncate">
                                                    {line.title}
                                                </p>
                                                <p className="text-[11px] text-[#7A6F8A] truncate">
                                                    {line.org}
                                                </p>
                                            </div>
                                            <a
                                                href={`tel:${line.tel}`}
                                                className="px-5 py-1.5 rounded-full border border-[#6D28D9]/50 bg-white/85 hover:bg-white text-xs font-bold text-[#3B2667] shrink-0 transition active:scale-95"
                                            >
                                                Call
                                            </a>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Bottom Fixed: Centered Logout */}
                        <div className="shrink-0 pt-3.5 pb-1 border-t border-slate-100 text-center">
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="w-full py-2 text-[15px] font-semibold text-[#C81E5A] hover:text-[#A31546] transition active:scale-95"
                            >
                                {t('drawer_sign_out', 'Logout')}
                            </Link>
                        </div>
                    </div>
                </div>
            )}

            {/* EMERGENCY HELPLINES NATIVE MODAL */}
            {showEmergencyModal && (
                <div className="absolute inset-0 z-50 flex items-end justify-center p-0 bg-slate-900/60 backdrop-blur-xs animate-fadeIn rounded-b-[40px] overflow-hidden">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowEmergencyModal(false)}
                    />
                    <div className="relative bg-white rounded-t-[32px] w-full p-6 shadow-2xl space-y-4 border-t border-rose-100 z-10">
                        <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mb-1" />
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center">
                                    <PhoneCall className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-slate-900">Emergency Support (Zambia)</h3>
                                    <p className="text-[10px] text-slate-500">Free, confidential 24/7 hotlines</p>
                                </div>
                            </div>
                            <button onClick={() => setShowEmergencyModal(false)} className="text-slate-400 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-2.5">
                            <a
                                href="tel:116"
                                className="block p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200/70 shadow-xs"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-800">Childline / Lifeline Zambia</span>
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">116</span>
                                </div>
                                <div className="text-sm font-extrabold text-emerald-700 mt-0.5">Toll-Free 116</div>
                                <div className="text-[10px] text-slate-500">24/7 reproductive & psychosocial support</div>
                            </a>

                            <a
                                href="tel:992"
                                className="block p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 to-pink-50 border border-rose-200/70 shadow-xs"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-800">National GBV Hotline</span>
                                    <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">992</span>
                                </div>
                                <div className="text-sm font-extrabold text-rose-700 mt-0.5">Toll-Free 992</div>
                                <div className="text-[10px] text-slate-500">Immediate emergency intervention</div>
                            </a>
                        </div>

                        <button
                            onClick={() => setShowEmergencyModal(false)}
                            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-2xl transition"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}

            {/* DISCREET STUDY NOTEBOOK PIN PROMPT MODAL */}
            {showPinModal && (
                <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn overflow-hidden">
                    <div
                        className="absolute inset-0 bg-transparent"
                        onClick={() => setShowPinModal(false)}
                    />
                    <div className="relative bg-white rounded-3xl w-full max-w-xs p-6 shadow-2xl space-y-4 border border-slate-200 z-10 text-center font-sans">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-800 flex items-center justify-center mx-auto shadow-inner">
                            <Shield className="w-6 h-6 text-emerald-700" />
                        </div>

                        <div>
                            <h3 className="font-bold text-sm text-slate-900">Enter Study Notebook Code</h3>
                            <p className="text-[11px] text-slate-500 mt-1">
                                Enter your 4-digit security code to return to your personal dashboard.
                            </p>
                        </div>

                        <form onSubmit={handleVerifyPin} className="space-y-3">
                            <div>
                                <input
                                    type="password"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={4}
                                    autoFocus
                                    value={pinInput}
                                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                    placeholder="••••"
                                    className="w-32 text-center text-2xl font-mono tracking-[0.5em] py-2 px-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none mx-auto block"
                                />
                                {pinError && (
                                    <p className="text-[11px] text-rose-600 font-semibold mt-1.5 animate-shake">
                                        {pinError}
                                    </p>
                                )}
                            </div>

                            <div className="flex space-x-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPinModal(false);
                                        setPinInput('');
                                        setPinError('');
                                    }}
                                    className="flex-1 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={pinInput.length !== 4 || isVerifyingPin}
                                    className="flex-1 py-2 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white rounded-xl shadow-xs transition disabled:opacity-50"
                                >
                                    {isVerifyingPin ? 'Verifying...' : 'Unlock'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            </div>
        </div>
    );
}
