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
    LogIn,
    LogOut,
    CheckCircle2,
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
    const [pushBannerDismissed, setPushBannerDismissed] = useState(() => {
        try {
            return window.sessionStorage.getItem('mwezi_push_banner_dismissed') === '1';
        } catch {
            return false;
        }
    });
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

        pollHeartbeat();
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
        if (!user) {
            return [
                { name: 'Explore', href: '/explore', icon: Home, match: '/explore', exact: true },
                { name: t('nav_learn', 'Learn'), href: '/learn', icon: BookOpen, match: '/learn' },
                { name: t('nav_luna', 'Luna AI'), href: '/luna/guest', icon: Sparkles, match: '/luna/guest' },
                { name: 'Hubs', href: '/support/map', icon: MapPin, match: '/support/map' },
                { name: 'Sign In', href: '/login', icon: LogIn, match: '/login' },
            ];
        }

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
                { name: t('nav_home', 'Home'), href: '/dashboard', icon: Home, match: '/dashboard', exact: true },
                { name: 'Sponsor', href: '/support/sponsor', icon: Heart, match: '/support/sponsor' },
                { name: 'Learn', href: '/learn', icon: BookOpen, match: '/learn' },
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
        if (!user) {
            return [
                {
                    title: 'Explore Mwezi (Guest)',
                    items: [
                        { name: 'Explore & Cycle Preview', href: '/explore', icon: Home, exact: true },
                        { name: t('drawer_learn', 'Learn Hub & Guides'), href: '/learn', icon: BookOpen },
                        { name: 'Myths vs. Facts', href: '/learn/myths-facts', icon: ShieldCheck },
                        { name: 'Ask Luna AI (5 Free Chats)', href: '/luna/guest', icon: Sparkles },
                    ],
                },
                {
                    title: 'Free Pads & Support',
                    items: [
                        { name: 'Find Free Pad Hubs & Clinics', href: '/support/map', icon: MapPin },
                        { name: 'Verified Partner Hubs', href: '/support/partners', icon: HeartHandshake },
                        { name: t('drawer_sponsor', 'Sponsor a Girl'), href: '/sponsor', icon: Heart },
                        { name: 'Mwezi Team', href: '/team', icon: Users },
                    ],
                },
                {
                    title: 'Account',
                    items: [
                        { name: 'Create Free Private Account', href: '/register', icon: CheckCircle2 },
                        { name: 'Sign In', href: '/login', icon: LogIn },
                    ],
                },
            ];
        }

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
                        { name: 'Mwezi Team', href: '/team', icon: Users },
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
                    { name: 'Mwezi Team', href: '/team', icon: Users },
                    { name: t('drawer_profile', 'Profile & Privacy Settings'), href: '/profile', icon: Settings },
                ],
            },
        ];
    };

    const navItems = getNavItems();
    const drawerSections = getDrawerSections();

    // Quick-disguise must hide everything identifying, including an open navigation drawer
    useEffect(() => {
        if (discreetMode) {
            setDrawerOpen(false);
        }
    }, [discreetMode]);

    const isPathActive = (href, exact = false) =>
        exact ? currentUrl === href : (currentUrl === href || currentUrl.startsWith(href + '/'));

    const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'M';

    const renderAvatar = (sizeClass = 'w-11 h-11 text-lg') =>
        user?.avatar ? (
            <img
                src={`/storage/${user.avatar}`}
                alt=""
                className={`${sizeClass} rounded-full object-cover shrink-0`}
            />
        ) : (
            <div
                aria-hidden="true"
                className={`${sizeClass} rounded-full bg-m3-secondary text-m3-on-secondary flex items-center justify-center font-bold shrink-0`}
            >
                {userInitial}
            </div>
        );

    const enableAlerts = async () => {
        const r = await enablePushNotifications(auth?.vapidPublicKey);
        if (r.ok) {
            setPushGranted(true);
            setDevicePushState('subscribed');
        }
    };

    /* M3 navigation-drawer destinations, shared by the modal drawer (compact/medium) and the
       persistent drawer (expanded). Active destination = full-pill indicator, no chevrons. */
    const renderDrawerSections = (onNavigate) =>
        drawerSections.map((section, sectionIdx) => (
            <div
                key={section.title}
                className={sectionIdx > 0 ? 'pt-3 mt-3 border-t border-m3-outline-variant' : ''}
            >
                <p className="text-m3-title-s text-m3-on-surface-variant px-4 pt-1 pb-2">
                    {section.title}
                </p>
                <ul className="space-y-0.5">
                    {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = isPathActive(item.href, item.exact);
                        const badgeCount = Number(item.badge) || 0;

                        return (
                            <li key={item.name}>
                                <Link
                                    href={item.href}
                                    prefetch="hover"
                                    onClick={onNavigate}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`group flex items-center gap-3 min-h-12 px-4 rounded-full text-m3-label-l transition-colors duration-m3-short ease-m3-standard ${
                                        isActive
                                            ? 'bg-m3-primary-container text-m3-on-primary-container'
                                            : 'text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] hover:text-m3-on-surface'
                                    }`}
                                >
                                    <Icon className="w-5 h-5 shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                                    <span className="flex-1 leading-snug">{item.name}</span>
                                    {badgeCount > 0 && (
                                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-m3-error text-m3-on-error text-m3-label-s flex items-center justify-center shrink-0">
                                            {badgeCount > 9 ? '9+' : badgeCount}
                                            <span className="sr-only"> unread</span>
                                        </span>
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        ));

    const crisisLines = [
        { title: 'Mental Health Support', org: 'Ministry of Health', tel: '116' },
        { title: 'Gender-Based Violence Help', org: 'Zambia Police Service', tel: '933' },
        { title: 'Reproductive Health Support', org: 'Family Health Division', tel: '992' },
    ];

    /* 24/7 Crisis Helpline (Zambia) — safety content stays one tap away in every drawer */
    const renderCrisisCard = () => (
        <section
            aria-labelledby="mwezi-crisis-title"
            className="rounded-m3-xl bg-m3-secondary-container text-m3-on-secondary-container p-4 space-y-2"
        >
            <h2 id="mwezi-crisis-title" className="flex items-center gap-2 text-m3-title-s">
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t('drawer_crisis_btn', '24/7 Crisis Helpline (Zambia)')}
            </h2>
            <ul className="divide-y divide-m3-on-secondary-container/15">
                {crisisLines.map((line) => (
                    <li key={line.title} className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-m3-label-l leading-snug">{line.title}</p>
                            <p className="text-m3-body-s opacity-80 leading-snug">{line.org}</p>
                        </div>
                        <a
                            href={`tel:${line.tel}`}
                            aria-label={`Call ${line.title} on ${line.tel}`}
                            className="inline-flex items-center justify-center min-h-10 px-4 rounded-full bg-m3-surface-container-lowest text-m3-secondary text-m3-label-l shrink-0 transition-transform duration-m3-short ease-m3-standard active:scale-95"
                        >
                            Call {line.tel}
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );

    const hasSideNavigation = showNav;

    return (
        <div className="relative min-h-app-screen w-full overflow-hidden bg-m3-surface-container font-sans selection:bg-purple-200/60 selection:text-[#0F172A]">

            {/* ADAPTIVE APP SHELL
                compact (<768px): edge-to-edge, bottom navigation bar
                medium (768–1279px): navigation rail + content pane
                expanded (>=1280px): persistent navigation drawer + content pane */}
            <div className="mwezi-app-shell relative z-10 w-full h-app-screen bg-m3-surface md:bg-m3-surface-container flex overflow-hidden [transform:translateZ(0)]">

                {discreetMode ? (
                    /* DISCREET STUDY MODE SCREEN (covers the whole window, including navigation) */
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
                        <div className="flex-1 overflow-y-auto hide-scrollbar">
                          <div className="w-full max-w-3xl mx-auto p-4 md:p-6 space-y-3.5">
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
                    </div>
                ) : (
                    <>
                        {/* MEDIUM: M3 NAVIGATION RAIL (menu opens the full modal drawer) */}
                        {hasSideNavigation && (
                            <nav
                                aria-label="Primary"
                                className="hidden md:flex xl:hidden w-20 shrink-0 flex-col items-center gap-1 pb-4 safe-top"
                            >
                                <button
                                    type="button"
                                    onClick={() => setDrawerOpen(true)}
                                    aria-label="Open app menu"
                                    aria-expanded={drawerOpen}
                                    className="w-12 h-12 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] transition-colors duration-m3-short"
                                >
                                    <Menu className="w-6 h-6" />
                                </button>
                                <Link
                                    href="/dashboard"
                                    aria-label="Mwezi home"
                                    className="mt-1 mb-4 w-14 h-14 rounded-m3-lg-inc bg-m3-primary text-m3-on-primary flex items-center justify-center shadow-xs transition-transform duration-m3-short ease-m3-spatial active:scale-95"
                                >
                                    <Moon className="w-6 h-6 fill-white/20" />
                                </Link>
                                <ul className="flex flex-col items-center gap-3 w-full">
                                    {navItems.map((item) => {
                                        const Icon = item.icon;
                                        const isActive = isPathActive(item.match, item.exact);
                                        const badgeCount = Number(item.badge) || 0;

                                        return (
                                            <li key={item.name} className="w-full">
                                                <Link
                                                    href={item.href}
                                                    prefetch={['mount', 'hover']}
                                                    cacheFor="15s"
                                                    aria-current={isActive ? 'page' : undefined}
                                                    aria-label={badgeCount > 0 ? `${item.name}, ${badgeCount} unread` : undefined}
                                                    className="group flex flex-col items-center gap-1 w-full min-h-[56px]"
                                                >
                                                    <span
                                                        className={`relative w-14 h-8 rounded-full flex items-center justify-center transition-colors duration-m3-medium ease-m3-standard ${
                                                            isActive
                                                                ? 'bg-m3-primary-container text-m3-on-primary-container'
                                                                : 'text-m3-on-surface-variant group-hover:bg-m3-on-surface/[0.08]'
                                                        }`}
                                                    >
                                                        <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                                                        {badgeCount > 0 && (
                                                            <span className="absolute top-0 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-m3-error text-m3-on-error text-[10px] font-bold flex items-center justify-center leading-none">
                                                                {badgeCount > 9 ? '9+' : badgeCount}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span
                                                        className={`text-m3-label-m text-center px-1 leading-tight ${
                                                            isActive ? 'text-m3-on-surface' : 'text-m3-on-surface-variant'
                                                        }`}
                                                    >
                                                        {item.name}
                                                    </span>
                                                </Link>
                                            </li>
                                        );
                                    })}
                                </ul>
                                <Link
                                    href="/profile"
                                    aria-label="Profile & settings"
                                    className="mt-auto rounded-full transition-transform duration-m3-short active:scale-95"
                                >
                                    {renderAvatar('w-10 h-10 text-base')}
                                </Link>
                            </nav>
                        )}

                        {/* EXPANDED: M3 PERSISTENT NAVIGATION DRAWER (all destinations + crisis lines) */}
                        {hasSideNavigation && (
                            <aside
                                aria-label="Main navigation"
                                className="hidden xl:flex w-[300px] shrink-0 flex-col min-h-0 pl-3 pr-1 safe-top pb-3"
                            >
                                <div className="flex items-center gap-3 px-3 pb-4">
                                    <Link
                                        href="/dashboard"
                                        aria-label="Mwezi home"
                                        className="w-12 h-12 rounded-m3-lg-inc bg-m3-primary text-m3-on-primary flex items-center justify-center shadow-xs shrink-0"
                                    >
                                        <Moon className="w-6 h-6 fill-white/20" />
                                    </Link>
                                    <span className="text-m3-title-l text-m3-on-surface tracking-tight">Mwezi</span>
                                </div>
                                <nav aria-label="Primary" className="flex-1 min-h-0 overflow-y-auto hide-scrollbar space-y-1 pr-2">
                                    {renderDrawerSections(undefined)}
                                    <div className="pt-4">{renderCrisisCard()}</div>
                                </nav>
                                <div className="mt-3 pt-3 pr-2 border-t border-m3-outline-variant flex items-center gap-3 px-3">
                                    <Link href="/profile" className="flex items-center gap-3 min-w-0 flex-1 rounded-full">
                                        {renderAvatar('w-10 h-10 text-base')}
                                        <span className="text-m3-label-l text-m3-on-surface leading-tight break-words">
                                            {user?.name || t('drawer_title', 'Mwezi Member')}
                                        </span>
                                    </Link>
                                    {isPushSupported() && !pushGranted && (
                                        <button
                                            type="button"
                                            onClick={enableAlerts}
                                            aria-label="Enable push notifications"
                                            title="Enable push notifications"
                                            className="w-10 h-10 rounded-full flex items-center justify-center text-m3-secondary hover:bg-m3-secondary/10 transition-colors shrink-0"
                                        >
                                            <Bell className="w-5 h-5" />
                                        </button>
                                    )}
                                    <Link
                                        href="/logout"
                                        method="post"
                                        as="button"
                                        aria-label={t('drawer_sign_out', 'Logout')}
                                        title={t('drawer_sign_out', 'Logout')}
                                        className="w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] transition-colors shrink-0"
                                    >
                                        <LogOut className="w-5 h-5" />
                                    </Link>
                                </div>
                            </aside>
                        )}

                        {/* CONTENT PANE (relative: page overlays & the bottom bar anchor here) */}
                        <div
                            className={`relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden bg-m3-surface md:rounded-m3-xl md:border md:border-m3-outline-variant/70 md:shadow-sm ${
                                hasSideNavigation ? 'md:my-3 md:mr-3' : 'md:m-3'
                            }`}
                        >
                        {/* TOP APP BAR */}
                        {!hideHeader && (
                        <header className="bg-m3-surface/85 backdrop-blur-xl px-4 md:px-6 pb-3 safe-top border-b border-m3-outline-variant/60 sticky top-0 z-40 shrink-0">
                          <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-2">
                            {/* Left: Back Button OR Brand Icon + Title */}
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                {backUrl ? (
                                    <Link
                                        href={backUrl}
                                        className="w-10 h-10 -ml-1 rounded-full text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] hover:text-m3-on-surface flex items-center justify-center shrink-0 transition active:scale-90"
                                        aria-label="Back"
                                    >
                                        <ChevronLeft className="w-6 h-6" />
                                    </Link>
                                ) : (
                                    <Link
                                        href="/dashboard"
                                        aria-label="Mwezi home"
                                        className={`w-10 h-10 rounded-m3-md bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0 shadow-xs active:scale-95 transition ${
                                            hasSideNavigation ? 'md:hidden' : ''
                                        }`}
                                    >
                                        <Moon className="w-5 h-5 text-white fill-white/20" />
                                    </Link>
                                )}
                                <div className="min-w-0 flex-1">
                                    {/* Not an <h1>: pages own their primary heading */}
                                    <span className="text-m3-title-m md:text-m3-title-l text-m3-on-surface tracking-tight leading-tight block break-words">
                                        {title}
                                    </span>
                                    {subtitle ? (
                                        <p className="text-m3-body-s text-m3-on-surface-variant leading-snug block break-words">
                                            {subtitle}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            {/* Right: Action Button, Parent Luna AI Quick Trigger, Quick Exit & Menu Trigger */}
                            <div className="flex items-center gap-1.5 shrink-0">
                                {actionButton}

                                {isTrustedContact && (
                                    <Link
                                        href="/luna"
                                        title="Ask Luna AI Assistant"
                                        aria-label="Ask Luna AI Assistant"
                                        className={`w-10 h-10 rounded-full flex items-center justify-center transition active:scale-90 ${
                                            currentUrl.startsWith('/luna')
                                                ? 'bg-m3-primary text-m3-on-primary'
                                                : 'bg-m3-primary-container text-m3-on-primary-container hover:brightness-95'
                                        }`}
                                    >
                                        <Sparkles className="w-5 h-5" />
                                    </Link>
                                )}

                                {/* Discreet Safety Mode Trigger (tonal: always findable, never the loudest thing) */}
                                <button
                                    type="button"
                                    onClick={() => setDiscreetMode(true)}
                                    title="Discreet Mode / Quick Disguise (ESC)"
                                    className="w-10 h-10 rounded-full bg-m3-secondary-container text-m3-on-secondary-container hover:brightness-95 flex items-center justify-center transition active:scale-90"
                                    aria-label="Quick Exit"
                                >
                                    <Shield className="w-5 h-5" />
                                </button>

                                {/* Native Drawer Menu Trigger (rail/drawer take over on medium+ windows) */}
                                <button
                                    type="button"
                                    onClick={() => setDrawerOpen(true)}
                                    aria-label="Open App Menu"
                                    aria-expanded={drawerOpen}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] transition active:scale-90 ${
                                        hasSideNavigation ? 'md:hidden' : ''
                                    }`}
                                >
                                    <Menu className="w-6 h-6" />
                                </button>
                            </div>
                          </div>
                        </header>
                        )}

                        {/* 1-TAP PUSH NOTIFICATION ACTIVATION STRIP (Shown when notifications are not yet enabled or need an iOS user gesture) */}
                        {user &&
                            !pushBannerDismissed &&
                            (devicePushState === 'default' || devicePushState === 'needs_gesture') &&
                            !currentUrl.startsWith('/family-connect') && (
                                <div className="px-4 md:px-6 pt-2 z-40 shrink-0">
                                    <div className="w-full max-w-3xl mx-auto bg-m3-primary-container text-m3-on-primary-container rounded-m3-lg pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2">
                                        <span className="text-m3-body-s font-medium leading-snug">
                                            <Bell className="inline w-3.5 h-3.5 mr-1.5 -mt-0.5" aria-hidden="true" />
                                            {devicePushState === 'needs_gesture'
                                                ? 'Tap once to activate closed-app alerts on this device'
                                                : 'Enable push notifications for cycle reminders, community & chats'}
                                        </span>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                onClick={enableAlerts}
                                                className="min-h-8 px-3.5 rounded-full bg-m3-primary text-m3-on-primary text-xs font-bold active:scale-95 transition"
                                            >
                                                Enable
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPushBannerDismissed(true);
                                                    try {
                                                        window.sessionStorage.setItem('mwezi_push_banner_dismissed', '1');
                                                    } catch {}
                                                }}
                                                aria-label="Dismiss notification prompt"
                                                className="w-8 h-8 rounded-full flex items-center justify-center text-m3-on-primary-container/70 hover:bg-m3-on-primary-container/10 transition"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                        {/* LIVE REALTIME IN-APP NOTIFICATION TOAST (M3 snackbar: inverse surface) */}
                        {liveToast && (!currentUrl.startsWith('/family-connect') || !['chat_message', 'media_message'].includes(liveToast.type)) && (
                            <div className="px-4 md:px-6 pt-2 z-50 shrink-0 animate-fadeIn" role="status" aria-live="polite">
                                <div className="w-full max-w-3xl mx-auto bg-m3-inverse-surface text-m3-inverse-on-surface rounded-m3-lg px-3.5 py-2.5 shadow-lg flex items-center justify-between gap-2.5">
                                    <Link
                                        href={liveToast.url || '/family-connect'}
                                        onClick={() => setLiveToast(null)}
                                        className="flex items-center gap-2.5 min-w-0 flex-1"
                                    >
                                        <Bell className="w-4 h-4 text-m3-inverse-primary shrink-0" />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <p className="text-m3-label-m leading-tight break-words">{liveToast.title}</p>
                                                {liveToast.type_label && (
                                                    <span className="px-1.5 py-0.5 rounded-m3-xs bg-m3-inverse-on-surface/15 text-m3-label-s uppercase text-m3-inverse-primary shrink-0">
                                                        {liveToast.type_label}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-m3-body-s opacity-90 leading-snug break-words">{liveToast.body}</p>
                                        </div>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setLiveToast(null)}
                                        className="w-9 h-9 rounded-full flex items-center justify-center opacity-80 hover:opacity-100 hover:bg-m3-inverse-on-surface/10 shrink-0"
                                        aria-label="Dismiss notification"
                                    >
                                        <X className="w-4 h-4" />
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
                                : `overflow-y-auto safe-x pt-3 md:pt-4 hide-scrollbar ${showNav ? 'pb-safe-nav' : 'safe-bottom'}`
                        }`}>
                            {/* Readable content column: phone-first pages stay comfortable instead of stretching */}
                            <div
                                key={currentUrl}
                                className={`w-full max-w-3xl mx-auto ${fullHeight ? 'flex-1 min-h-0 flex flex-col mwezi-page-enter' : 'mwezi-page-enter'}`}
                            >
                                {children}
                            </div>
                        </main>

                        {/* COMPACT: M3 NAVIGATION BAR (floating, curved-edge safe, 48px+ targets) */}
                        {showNav && (
                            <div className="md:hidden absolute safe-bottom-nav inset-x-4 z-40 pointer-events-none">
                                <nav aria-label="Primary" className="mwezi-bottom-nav pointer-events-auto max-w-lg mx-auto bg-m3-surface-container-low/95 backdrop-blur-2xl rounded-full px-1.5 py-1.5">
                                    <ul className="flex items-center justify-around">
                                        {navItems.map((item) => {
                                            const Icon = item.icon;
                                            const isActive = isPathActive(item.match, item.exact);
                                            const badgeCount = Number(item.badge) || 0;

                                            return (
                                                <li key={item.name} className="flex-1 min-w-0 flex justify-center">
                                                    <Link
                                                        href={item.href}
                                                        prefetch={['mount', 'hover']}
                                                        cacheFor="15s"
                                                        aria-current={isActive ? 'page' : undefined}
                                                        aria-label={badgeCount > 0 ? `${item.name}, ${badgeCount} unread` : (item.shortName ? item.name : undefined)}
                                                        className="group min-w-[48px] min-h-[48px] w-full flex flex-col items-center justify-center gap-0.5 px-1 active:scale-95 transition-transform duration-m3-short ease-m3-standard"
                                                    >
                                                        <span
                                                            className={`relative w-14 h-8 rounded-full flex items-center justify-center transition-colors duration-m3-medium ease-m3-standard ${
                                                                isActive
                                                                    ? 'bg-m3-primary-container text-m3-on-primary-container'
                                                                    : 'text-m3-on-surface-variant group-hover:bg-m3-on-surface/[0.08]'
                                                            }`}
                                                        >
                                                            <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                                                            {badgeCount > 0 && (
                                                                <span className="absolute top-0 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-m3-error text-m3-on-error text-[10px] font-bold flex items-center justify-center leading-none">
                                                                    {badgeCount > 9 ? '9+' : badgeCount}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span
                                                            className={`text-m3-label-s leading-none truncate max-w-full ${
                                                                isActive ? 'text-m3-on-surface font-bold' : 'text-m3-on-surface-variant'
                                                            }`}
                                                        >
                                                            {item.shortName ?? item.name}
                                                        </span>
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </nav>
                            </div>
                        )}
                        </div>
                    </>
                )}

            {/* M3 MODAL NAVIGATION DRAWER (compact & medium; scrim closes it) */}
            {drawerOpen && !discreetMode && (
                <div className="absolute inset-0 z-50 flex overflow-hidden">
                    <div
                        className="absolute inset-0 bg-m3-scrim/40 animate-fadeIn"
                        onClick={() => setDrawerOpen(false)}
                        aria-hidden="true"
                    />
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="App menu"
                        className="relative z-10 w-[88%] max-w-[360px] h-full bg-m3-surface-container-low rounded-r-m3-xl shadow-2xl pl-3 pr-2 safe-top safe-bottom flex flex-col overflow-hidden animate-drawer-in"
                    >
                        {/* Header: avatar + name, close */}
                        <div className="shrink-0 flex items-center justify-between gap-2 px-1 pb-3">
                            <Link
                                href="/profile"
                                onClick={() => setDrawerOpen(false)}
                                className="flex items-center gap-3 min-w-0 rounded-full"
                            >
                                {renderAvatar()}
                                <span className="text-m3-title-m text-m3-on-surface leading-tight break-words">
                                    {user?.name || t('drawer_title', 'Mwezi Member')}
                                </span>
                            </Link>
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(false)}
                                className="w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface-variant hover:bg-m3-on-surface/[0.08] transition shrink-0"
                                aria-label="Close Drawer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {(isTrustedContact || (isPushSupported() && !pushGranted)) && (
                            <div className="shrink-0 flex flex-wrap gap-2 px-1 pb-3">
                                {isTrustedContact && (
                                    <Link
                                        href="/luna"
                                        prefetch="hover"
                                        onClick={() => setDrawerOpen(false)}
                                        className="inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-m3-label-l transition hover:brightness-95"
                                    >
                                        <Sparkles className="w-4 h-4" />
                                        <span>Luna AI</span>
                                    </Link>
                                )}
                                {isPushSupported() && !pushGranted && (
                                    <button
                                        type="button"
                                        onClick={enableAlerts}
                                        className="inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-m3-label-l transition hover:brightness-95"
                                        title="Enable Push Notifications"
                                    >
                                        <Bell className="w-4 h-4" />
                                        <span>Enable alerts</span>
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Scrollable: Categorized Sections + 24/7 Crisis Helpline Card */}
                        <nav aria-label="All destinations" className="flex-1 min-h-0 overflow-y-auto pt-1 pb-4 space-y-1 hide-scrollbar">
                            {renderDrawerSections(() => setDrawerOpen(false))}
                            <div className="pt-4 px-1">{renderCrisisCard()}</div>
                        </nav>

                        {/* Bottom Fixed: Logout */}
                        <div className="shrink-0 pt-2 pb-1 border-t border-m3-outline-variant">
                            <Link
                                href="/logout"
                                method="post"
                                as="button"
                                className="w-full flex items-center gap-3 min-h-12 px-4 rounded-full text-m3-label-l text-m3-secondary hover:bg-m3-secondary/10 transition"
                            >
                                <LogOut className="w-5 h-5" />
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
                                className="block p-3.5 rounded-m3-lg-inc bg-m3-tertiary-container text-m3-on-tertiary-container"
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
                                className="block p-3.5 rounded-m3-lg-inc bg-m3-secondary-container text-m3-on-secondary-container"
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
