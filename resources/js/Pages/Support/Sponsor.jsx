import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import MobileAppLayout from '@/Layouts/MobileAppLayout';
import AppModal from '@/Components/AppModal';
import {
    Heart,
    CheckCircle2,
    ArrowRight,
    Smartphone,
    CreditCard,
    Lock,
    Building2,
    Loader2,
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    Package,
    Gift,
    Coins,
    MapPin,
    Navigation,
    ExternalLink,
    Phone,
    Clock,
    Megaphone,
} from 'lucide-react';

const MATERIAL_OPTIONS = [
    { label: 'Reusable Washable Pad Packs', defaultUnit: 'packs' },
    { label: 'Disposable Sanitary Pads (Packs)', defaultUnit: 'packs' },
    { label: 'Emergency Dignity Kits', defaultUnit: 'kits' },
    { label: 'Underwear / Panties (New Packs)', defaultUnit: 'packs' },
    { label: 'Antibacterial Soap & Hygiene Bars', defaultUnit: 'bars' },
    { label: 'Pain Relief / Hot Water Bottles', defaultUnit: 'pieces' },
    { label: 'School Uniforms / Spare Skirts', defaultUnit: 'pieces' },
    { label: 'Other Physical Material', defaultUnit: 'items' },
];

const OTHER_RESOURCE_OPTIONS = [
    { label: 'Printed Menstrual Health Booklets / IEC Materials', defaultUnit: 'copies' },
    { label: 'Health & Hygiene Education Workshop (Volunteer)', defaultUnit: 'sessions' },
    { label: 'Transport / Logistics Support for Pad Delivery', defaultUnit: 'trips' },
    { label: 'Storage Containers / School Safe-Space Lockers', defaultUnit: 'sets' },
    { label: 'Washing Basins & Drying Lines for Schools', defaultUnit: 'sets' },
    { label: 'Other Resource', defaultUnit: 'items' },
];

// Distinct solid color theme per campaign (inline hex guarantees it never turns white)
const CAMPAIGN_THEMES = [
    {
        bg: '#E11D48', // Rose
        sub: 'text-rose-100',
        dotActive: 'bg-rose-600',
        dotIdle: 'bg-rose-200 hover:bg-rose-300',
        pillSelected: 'bg-white text-rose-600',
    },
    {
        bg: '#7C3AED', // Royal Purple
        sub: 'text-purple-100',
        dotActive: 'bg-[#7C3AED]',
        dotIdle: 'bg-purple-200 hover:bg-purple-300',
        pillSelected: 'bg-white text-[#6D28D9]',
    },
    {
        bg: '#059669', // Emerald
        sub: 'text-emerald-100',
        dotActive: 'bg-emerald-600',
        dotIdle: 'bg-emerald-200 hover:bg-emerald-300',
        pillSelected: 'bg-white text-emerald-700',
    },
    {
        bg: '#D97706', // Amber
        sub: 'text-amber-100',
        dotActive: 'bg-amber-600',
        dotIdle: 'bg-amber-200 hover:bg-amber-300',
        pillSelected: 'bg-white text-amber-700',
    },
    {
        bg: '#2563EB', // Sapphire Blue
        sub: 'text-blue-100',
        dotActive: 'bg-blue-600',
        dotIdle: 'bg-blue-200 hover:bg-blue-300',
        pillSelected: 'bg-white text-blue-700',
    },
    {
        bg: '#C026D3', // Fuchsia Plum
        sub: 'text-fuchsia-100',
        dotActive: 'bg-fuchsia-600',
        dotIdle: 'bg-fuchsia-200 hover:bg-fuchsia-300',
        pillSelected: 'bg-white text-fuchsia-700',
    },
];

function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function getHubMapsUrl(hub) {
    if (!hub) return null;
    if (hub.google_maps_url) return hub.google_maps_url;
    if (hub.latitude && hub.longitude) {
        return `https://www.google.com/maps/dir/?api=1&destination=${hub.latitude},${hub.longitude}`;
    }
    const query = encodeURIComponent([hub.organization_name, hub.address, hub.district, hub.province, 'Zambia'].filter(Boolean).join(', '));
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export default function SponsorPortal({
    campaigns: propCampaigns = [],
    campaign: legacyCampaign = null,
    recentDonations = [],
    hubs = [],
    sponsorStats = null,
    paymentResult: initialPaymentResult,
    dropoffPledge: initialDropoffPledge,
    lencoPublicKey = '',
}) {
    const { auth } = usePage().props;
    const user = auth?.user;

    const campaigns = useMemo(() => {
        if (Array.isArray(propCampaigns) && propCampaigns.length > 0) return propCampaigns;
        return legacyCampaign ? [legacyCampaign] : [];
    }, [propCampaigns, legacyCampaign]);

    // Campaign carousel state
    const [activeSlide, setActiveSlide] = useState(0);
    const touchStartX = useRef(null);

    // Donation amount & item state
    const [isCustomAmount, setIsCustomAmount] = useState(false);
    const [customAmountInput, setCustomAmountInput] = useState('100');
    const [selectedMaterialPreset, setSelectedMaterialPreset] = useState(MATERIAL_OPTIONS[0].label);
    const [customMaterialText, setCustomMaterialText] = useState('');
    const [selectedOtherPreset, setSelectedOtherPreset] = useState(OTHER_RESOURCE_OPTIONS[0].label);
    const [customOtherText, setCustomOtherText] = useState('');

    // Nearest Hub geolocation & province filter state
    const [userCoords, setUserCoords] = useState(null);
    const [locating, setLocating] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [provinceFilter, setProvinceFilter] = useState(user?.province || '');

    // Modals state
    const [activePayment, setActivePayment] = useState(initialPaymentResult || null);
    const [verificationStatus, setVerificationStatus] = useState(initialPaymentResult?.status || null);
    const [verificationMessage, setVerificationMessage] = useState(initialPaymentResult?.instruction || '');
    const [verificationDetails, setVerificationDetails] = useState(null);
    const [pollSeconds, setPollSeconds] = useState(0);
    const [widgetOpen, setWidgetOpen] = useState(false);
    const [activeDropoffPledge, setActiveDropoffPledge] = useState(initialDropoffPledge || null);

    const pollingIntervalRef = useRef(null);

    const { data, setData, post, processing, errors } = useForm({
        resource_category: 'money',
        campaign_id: campaigns[0]?.id ? String(campaigns[0].id) : '',
        donation_type: 'reusable_pad_pack',
        amount_zmw: 150,
        item_description: MATERIAL_OPTIONS[0].label,
        quantity: 10,
        unit: MATERIAL_OPTIONS[0].defaultUnit,
        donor_name: user?.name || '',
        donor_email: user?.email || '',
        donor_phone: user?.phone || '',
        payment_method: 'broadpay_momo',
        target_hub_id: hubs[0]?.id ? String(hubs[0].id) : '',
    });

    // Compute hubs sorted by nearest GPS distance or matching province/district
    const rankedHubs = useMemo(() => {
        const list = hubs.map((hub) => {
            let distanceKm = null;
            if (userCoords && hub.latitude && hub.longitude) {
                distanceKm = haversineKm(userCoords.lat, userCoords.lng, Number(hub.latitude), Number(hub.longitude));
            }
            const provinceMatch = provinceFilter && hub.province?.toLowerCase() === provinceFilter.toLowerCase();
            const districtMatch = user?.district && hub.district?.toLowerCase() === user.district.toLowerCase();
            return {
                ...hub,
                distanceKm,
                provinceMatch,
                districtMatch,
            };
        });

        return list.sort((a, b) => {
            if (a.distanceKm !== null && b.distanceKm !== null) {
                return a.distanceKm - b.distanceKm;
            }
            if (a.distanceKm !== null) return -1;
            if (b.distanceKm !== null) return 1;
            if (a.districtMatch !== b.districtMatch) return a.districtMatch ? -1 : 1;
            if (a.provinceMatch !== b.provinceMatch) return a.provinceMatch ? -1 : 1;
            return (a.organization_name || '').localeCompare(b.organization_name || '');
        });
    }, [hubs, userCoords, provinceFilter, user?.district]);

    const filteredHubs = useMemo(() => {
        if (!provinceFilter) return rankedHubs;
        const matches = rankedHubs.filter((h) => h.province?.toLowerCase() === provinceFilter.toLowerCase());
        return matches.length > 0 ? matches : rankedHubs;
    }, [rankedHubs, provinceFilter]);

    const availableProvinces = useMemo(() => {
        return [...new Set(hubs.map((h) => h.province).filter(Boolean))].sort();
    }, [hubs]);

    const nearestHub = filteredHubs[0] || rankedHubs[0] || null;
    const selectedHub = useMemo(
        () => rankedHubs.find((h) => String(h.id) === String(data.target_hub_id)) || nearestHub,
        [rankedHubs, data.target_hub_id, nearestHub]
    );

    // Keep target_hub_id synced to nearest hub when GPS or province filter changes
    useEffect(() => {
        if (data.resource_category !== 'money' && nearestHub) {
            if (!data.target_hub_id || userCoords || provinceFilter) {
                setData('target_hub_id', String(nearestHub.id));
            }
        }
    }, [nearestHub?.id, userCoords, provinceFilter, data.resource_category]);

    const launchedReferenceRef = useRef(null);
    const lencoScriptPromiseRef = useRef(null);

    const loadLencoScript = (scriptUrl) => {
        if (typeof window !== 'undefined' && window.LencoPay && typeof window.LencoPay.getPaid === 'function') {
            return Promise.resolve(window.LencoPay);
        }

        const url = scriptUrl || 'https://pay.lenco.co/js/v1/inline.js';

        if (lencoScriptPromiseRef.current) {
            return lencoScriptPromiseRef.current;
        }

        lencoScriptPromiseRef.current = new Promise((resolve, reject) => {
            const timeoutId = setTimeout(() => {
                lencoScriptPromiseRef.current = null;
                reject(new Error('Lenco Checkout took too long to load. Please check your internet connection and tap Open Lenco Checkout.'));
            }, 12000);

            const finishOk = () => {
                clearTimeout(timeoutId);
                if (window.LencoPay && typeof window.LencoPay.getPaid === 'function') {
                    resolve(window.LencoPay);
                } else {
                    lencoScriptPromiseRef.current = null;
                    reject(new Error('Lenco Checkout loaded but did not initialize. Please try again.'));
                }
            };

            const finishErr = () => {
                clearTimeout(timeoutId);
                lencoScriptPromiseRef.current = null;
                reject(new Error('Could not load Lenco Checkout script. Please check your internet connection.'));
            };

            const existing = document.querySelector(`script[src="${url}"]`);
            if (existing) {
                if (existing.dataset.lencoLoaded === '1') {
                    finishOk();
                    return;
                }
                existing.addEventListener('load', finishOk, { once: true });
                existing.addEventListener('error', finishErr, { once: true });
                return;
            }

            const script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.onload = () => {
                script.dataset.lencoLoaded = '1';
                finishOk();
            };
            script.onerror = finishErr;
            document.head.appendChild(script);
        });

        return lencoScriptPromiseRef.current;
    };

    // Preload Lenco Checkout script as soon as the Sponsor page mounts
    useEffect(() => {
        if (lencoPublicKey) {
            loadLencoScript('https://pay.lenco.co/js/v1/inline.js').catch(() => {});
        }
    }, [lencoPublicKey]);

    const launchLencoWidget = async (payment) => {
        if (!payment || payment.mode !== 'widget') return;
        if (!payment.public_key) {
            setVerificationStatus('failed');
            setVerificationMessage('Lenco Public Key (LENCO_PUBLIC_KEY) is not configured on the server.');
            return;
        }

        setVerificationStatus('widget_ready');
        setVerificationMessage('Loading Lenco Checkout...');

        try {
            const lenco = await loadLencoScript(payment.script_url);
            if (!lenco || typeof lenco.getPaid !== 'function') {
                setVerificationStatus('failed');
                setVerificationMessage('Lenco Checkout script could not initialize. Please refresh and try again.');
                return;
            }

            // Hide Mwezi's modal while Lenco's full-screen iframe popup is active on iOS/Android
            setWidgetOpen(true);

            // Safety fallback: if Lenco's iframe is blocked by browser/adblocker and never opens, restore our modal
            const openGuard = setTimeout(() => {
                const lencoFrame = document.getElementById('lenco-pay-iframe');
                if (!lencoFrame || lencoFrame.style.visibility === 'hidden') {
                    setWidgetOpen(false);
                    setVerificationStatus('widget_ready');
                    setVerificationMessage('Lenco popup is taking a moment — tap Open Lenco Checkout below to retry.');
                }
            }, 6000);

            lenco.getPaid({
                key: payment.public_key,
                reference: payment.reference,
                email: payment.email || 'supporter@mwezi.org',
                amount: Number(payment.amount),
                currency: payment.currency || 'ZMW',
                label: payment.label || 'Mwezi — Sponsor a Girl',
                channels: Array.isArray(payment.channels) ? payment.channels : ['mobile-money', 'card'],
                customer: {
                    firstName: payment.first_name || 'Kind',
                    lastName: payment.last_name || 'Supporter',
                    phone: payment.phone || '',
                },
                onSuccess: async () => {
                    clearTimeout(openGuard);
                    setWidgetOpen(false);
                    setVerificationStatus('pending');
                    setVerificationMessage('Confirming your payment with Lenco...');
                    try {
                        const verifyRes = await fetch(`/sponsor/verify/${encodeURIComponent(payment.reference)}`, {
                            headers: { Accept: 'application/json' },
                        });
                        const data = await verifyRes.json();
                        setVerificationDetails(data);
                        if (data?.status === 'completed' || data?.status === 'failed') {
                            setVerificationStatus(data.status);
                            setVerificationMessage(data.message);
                        }
                    } catch {
                        // Keep 'pending': the status poller will keep checking with the server.
                    }
                },
                onConfirmationPending: () => {
                    clearTimeout(openGuard);
                    setWidgetOpen(false);
                    setVerificationStatus('pending');
                    setVerificationMessage('Your Mobile Money payment is pending PIN confirmation. We will confirm it automatically.');
                },
                onClose: () => {
                    clearTimeout(openGuard);
                    setWidgetOpen(false);
                    setVerificationStatus((curr) => {
                        if (curr === 'completed' || curr === 'pending') return curr;
                        setVerificationMessage('Checkout window closed before completion. Tap below to reopen Lenco Checkout.');
                        return 'widget_ready';
                    });
                },
            });
        } catch (err) {
            setWidgetOpen(false);
            setVerificationStatus('failed');
            setVerificationMessage(err?.message || 'Unable to open Lenco Checkout right now. Please check your connection.');
        }
    };

    // Sync flash props (deduplicated per reference so widget only auto-opens once)
    useEffect(() => {
        if (initialPaymentResult) {
            setActivePayment(initialPaymentResult);
            if (launchedReferenceRef.current !== initialPaymentResult.reference) {
                setVerificationStatus(initialPaymentResult.status);
                setVerificationMessage(initialPaymentResult.instruction);
                if (initialPaymentResult.mode === 'widget') {
                    launchedReferenceRef.current = initialPaymentResult.reference;
                    launchLencoWidget(initialPaymentResult);
                }
            }
        }
    }, [initialPaymentResult]);

    useEffect(() => {
        if (initialDropoffPledge) {
            setActiveDropoffPledge(initialDropoffPledge);
        }
    }, [initialDropoffPledge]);

    // Polling logic when Lenco payment status is pending
    useEffect(() => {
        if (activePayment?.reference && (verificationStatus === 'pending' || verificationStatus === 'pay-offline')) {
            const checkStatus = async () => {
                try {
                    const response = await fetch(`/sponsor/verify/${encodeURIComponent(activePayment.reference)}`, {
                        headers: { Accept: 'application/json' },
                    });
                    const res = await response.json();

                    if (res.status === 'completed') {
                        setVerificationStatus('completed');
                        setVerificationDetails(res);
                        setVerificationMessage('Payment verified and confirmed by Lenco Gateway! Thank you.');
                        if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
                    } else if (res.status === 'failed') {
                        setVerificationStatus('failed');
                        setVerificationMessage(res.message || 'Payment prompt was cancelled or timed out.');
                        if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
                    }
                } catch (err) {
                    console.log('Status polling tick:', err);
                }
            };

            pollingIntervalRef.current = setInterval(checkStatus, 3000);
            return () => {
                if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);
            };
        }
    }, [activePayment, verificationStatus]);

    useEffect(() => {
        let timer;
        if (verificationStatus === 'pending') {
            timer = setInterval(() => setPollSeconds((s) => s + 1), 1000);
        } else {
            setPollSeconds(0);
        }
        return () => clearInterval(timer);
    }, [verificationStatus]);

    const handleSlideChange = (nextIndex) => {
        if (campaigns.length === 0) return;
        const wrapped = (nextIndex + campaigns.length) % campaigns.length;
        setActiveSlide(wrapped);
        if (campaigns[wrapped]?.id) {
            setData('campaign_id', String(campaigns[wrapped].id));
        }
    };

    const handleTouchStart = (e) => {
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e) => {
        if (touchStartX.current === null || campaigns.length <= 1) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 40) {
            handleSlideChange(delta < 0 ? activeSlide + 1 : activeSlide - 1);
        }
        touchStartX.current = null;
    };

    const handleCategorySwitch = (category) => {
        if (category === 'money') {
            setData((prev) => ({
                ...prev,
                resource_category: 'money',
            }));
        } else if (category === 'materials') {
            const option = MATERIAL_OPTIONS.find((m) => m.label === selectedMaterialPreset) || MATERIAL_OPTIONS[0];
            const desc = option.label === 'Other Physical Material' ? customMaterialText : option.label;
            setData((prev) => ({
                ...prev,
                resource_category: 'materials',
                item_description: desc,
                unit: option.defaultUnit,
                quantity: prev.quantity || 10,
                target_hub_id: prev.target_hub_id || (nearestHub ? String(nearestHub.id) : ''),
            }));
        } else {
            const option = OTHER_RESOURCE_OPTIONS.find((o) => o.label === selectedOtherPreset) || OTHER_RESOURCE_OPTIONS[0];
            const desc = option.label === 'Other Resource' ? customOtherText : option.label;
            setData((prev) => ({
                ...prev,
                resource_category: 'other_resources',
                item_description: desc,
                unit: option.defaultUnit,
                quantity: prev.quantity || 1,
                target_hub_id: prev.target_hub_id || (nearestHub ? String(nearestHub.id) : ''),
            }));
        }
    };

    const handleLocateNearestHub = () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setLocationError('Location is not supported by this browser. Select your province below instead.');
            return;
        }
        setLocating(true);
        setLocationError('');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                setProvinceFilter('');
                setLocating(false);
            },
            () => {
                setLocationError('Could not access GPS location. You can pick your province below to find the nearest hub.');
                setLocating(false);
            },
            { enableHighAccuracy: false, timeout: 8000 }
        );
    };

    const presetTiers = [
        {
            type: 'reusable_pad_pack',
            amount: 150,
            title: 'Sponsor 1 Girl',
            desc: 'Provides 1 set of 4 washable pads + soap lasting 2 school years.',
            girls: 1,
        },
        {
            type: 'emergency_kit_bundle',
            amount: 450,
            title: 'School Dignity Kit Bundle',
            desc: 'Stocks 15 emergency menstrual kits in a local school safe space.',
            girls: 3,
        },
        {
            type: 'sponsor_a_girl_annual',
            amount: 1800,
            title: 'Sponsor 12 Girls Annually',
            desc: 'Full year of dignity packs, attendance monitoring, and hygiene guidance.',
            girls: 12,
        },
    ];

    const handleSelectTier = (tier) => {
        setIsCustomAmount(false);
        setData((prev) => ({
            ...prev,
            amount_zmw: tier.amount,
            donation_type: tier.type,
        }));
    };

    const handleSelectCustom = () => {
        setIsCustomAmount(true);
        const parsed = Math.max(10, parseFloat(customAmountInput) || 50);
        setData((prev) => ({
            ...prev,
            amount_zmw: parsed,
            donation_type: 'custom_amount',
        }));
    };

    const handleCustomAmountChange = (e) => {
        const val = e.target.value;
        setCustomAmountInput(val);
        const parsed = parseFloat(val) || 0;
        setData((prev) => ({
            ...prev,
            amount_zmw: parsed,
            donation_type: 'custom_amount',
        }));
    };

    const handleQuickAmountChip = (amt) => {
        setIsCustomAmount(true);
        setCustomAmountInput(String(amt));
        setData((prev) => ({
            ...prev,
            amount_zmw: amt,
            donation_type: 'custom_amount',
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        post(route('public.sponsor.store'), {
            preserveScroll: true,
            onSuccess: (page) => {
                if (page.props.paymentResult) {
                    setActivePayment(page.props.paymentResult);
                    setVerificationStatus(page.props.paymentResult.status);
                    setVerificationMessage(page.props.paymentResult.instruction);
                    if (
                        page.props.paymentResult.mode === 'widget' &&
                        launchedReferenceRef.current !== page.props.paymentResult.reference
                    ) {
                        launchedReferenceRef.current = page.props.paymentResult.reference;
                        launchLencoWidget(page.props.paymentResult);
                    }
                }
                if (page.props.dropoffPledge) {
                    setActiveDropoffPledge(page.props.dropoffPledge);
                }
            },
        });
    };

    const girlsSupported = Math.max(1, Math.floor((Number(data.amount_zmw) || 0) / 150));

    const detectNetwork = (phone) => {
        if (!phone) return null;
        const cleaned = phone.replace(/[^0-9]/g, '');
        const normalized = cleaned.startsWith('260') ? '0' + cleaned.substring(3) : cleaned;
        if (normalized.startsWith('097') || normalized.startsWith('077')) return { name: 'Airtel Money', color: 'bg-red-500 text-white' };
        if (normalized.startsWith('096') || normalized.startsWith('076')) return { name: 'MTN MoMo', color: 'bg-yellow-400 text-slate-900 font-bold' };
        if (normalized.startsWith('095') || normalized.startsWith('075')) return { name: 'Zamtel Kwacha', color: 'bg-emerald-600 text-white' };
        return null;
    };

    const networkBadge = detectNetwork(data.donor_phone);
    const isPublicSponsor = !user || (typeof window !== 'undefined' && window.location.pathname === '/sponsor');

    const isPhysicalDonation = data.resource_category !== 'money';
    const canSubmit = isPhysicalDonation
        ? Boolean(data.item_description?.trim()) && Number(data.quantity) >= 1 && (data.resource_category !== 'materials' || hubs.length === 0 || Boolean(data.target_hub_id))
        : Number(data.amount_zmw) >= 10;

    return (
        <MobileAppLayout
            title="Sponsor a Girl"
            backUrl={user ? '/support' : '/'}
            showNav={!isPublicSponsor}
        >
            <Head title="Sponsor a Girl - Mwezi Platform" />

            <div className="space-y-4 pb-8">
                {/* User Status Bar */}
                <div className="flex items-center justify-end">
                    {user ? (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200/60 px-2.5 py-1 rounded-full">
                            Logged In: {user.name}
                        </span>
                    ) : (
                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200/60 px-2.5 py-1 rounded-full">
                            Guest Sponsor (No Sign In Required)
                        </span>
                    )}
                </div>

                {/* SPONSOR IMPACT MATRIX BAR */}
                {sponsorStats && (
                    <div className="w-full max-w-[440px] mx-auto grid grid-cols-4 gap-1.5 bg-white rounded-2xl p-3 border border-slate-200 shadow-xs">
                        <div className="text-center px-1">
                            <p className="text-[13px] font-extrabold text-slate-900">
                                K{Number(sponsorStats.total_donated_zmw || 0).toLocaleString()}
                            </p>
                            <p className="text-[9.5px] font-semibold text-slate-500">Total Raised</p>
                        </div>
                        <div className="text-center px-1 border-l border-slate-100">
                            <p className="text-[13px] font-extrabold text-[#6D28D9]">
                                {sponsorStats.girls_supported || 0}
                            </p>
                            <p className="text-[9.5px] font-semibold text-slate-500">Girls Reached</p>
                        </div>
                        <div className="text-center px-1 border-l border-slate-100">
                            <p className="text-[13px] font-extrabold text-emerald-700">
                                {sponsorStats.hubs_reached_count || 0}
                            </p>
                            <p className="text-[9.5px] font-semibold text-slate-500">Verified Hubs</p>
                        </div>
                        <div className="text-center px-1 border-l border-slate-100">
                            <p className="text-[13px] font-extrabold text-rose-600">
                                {user ? (sponsorStats.my_girls_supported || 0) : (sponsorStats.completed_donations_count || 0)}
                            </p>
                            <p className="text-[9.5px] font-semibold text-slate-500">
                                {user ? 'Your Girls' : 'Donations'}
                            </p>
                        </div>
                    </div>
                )}

                {/* AVAILABLE CAMPAIGNS SLIDER (Centered cleanly on tablet & desktop) */}
                {campaigns.length === 0 ? (
                    <div className="w-full max-w-[440px] mx-auto bg-white rounded-3xl p-5 border border-slate-200 text-center space-y-2 shadow-xs">
                        <div className="w-11 h-11 rounded-2xl bg-purple-100 text-[#7C3AED] flex items-center justify-center mx-auto">
                            <Megaphone className="w-5 h-5" />
                        </div>
                        <h2 className="font-bold text-sm text-[#2D2638]">No Active Campaigns Available Yet</h2>
                        <p className="text-xs text-[#6E637C] leading-relaxed">
                            There are currently no active campaigns listed. You can still contribute money, physical materials, or resources to the general Mwezi Dignity Fund below.
                        </p>
                    </div>
                ) : (
                    <div className="w-full max-w-[440px] mx-auto space-y-2.5">
                        <div className="relative overflow-hidden rounded-3xl" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
                            <div
                                className="flex transition-transform duration-300 ease-out"
                                style={{ transform: `translateX(-${activeSlide * 100}%)` }}
                            >
                                {campaigns.map((camp, idx) => {
                                    const raised = Number(camp.raised_amount_zmw || 0);
                                    const target = Number(camp.target_amount_zmw || 0);
                                    const pct = target > 0 ? Math.min(100, Math.round((raised / target) * 100)) : 0;
                                    const isChosen = String(data.campaign_id) === String(camp.id);
                                    const theme = CAMPAIGN_THEMES[idx % CAMPAIGN_THEMES.length];

                                    return (
                                        <div
                                            key={camp.id}
                                            style={{ backgroundColor: theme.bg }}
                                            className="w-full shrink-0 text-white p-5 space-y-3 relative overflow-hidden"
                                        >
                                            <div className="relative z-10 space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center space-x-1.5">
                                                        <Heart className="w-4 h-4 text-white fill-white" />
                                                        <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.sub}`}>
                                                            Active Campaign
                                                        </span>
                                                    </div>
                                                    {campaigns.length > 1 && (
                                                        <span className="text-[10px] font-bold bg-black/20 px-2 py-0.5 rounded-full">
                                                            {activeSlide + 1} / {campaigns.length}
                                                        </span>
                                                    )}
                                                </div>

                                                <h1 className="font-extrabold text-base sm:text-lg leading-tight text-white">
                                                    {camp.title}
                                                </h1>

                                                {camp.description && (
                                                    <p className={`text-xs ${theme.sub} leading-relaxed font-medium`}>
                                                        {camp.description}
                                                    </p>
                                                )}

                                                {/* Progress Bar */}
                                                <div className="pt-1.5">
                                                    <div className="flex justify-between items-center text-xs mb-1 font-bold">
                                                        <span className="text-white">ZMW {raised.toLocaleString()}</span>
                                                        <span className={`${theme.sub} text-[11px]`}>
                                                            Goal: ZMW {target.toLocaleString()}
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-2.5 bg-black/20 rounded-full overflow-hidden p-0.5">
                                                        <div
                                                            className="h-full bg-white rounded-full transition-all duration-500"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                    <div className={`flex justify-between items-center text-[10px] ${theme.sub} mt-1.5 font-medium`}>
                                                        <span>{pct}% Funded</span>
                                                        <span>{camp.target_girls_count || 0} Girls Target</span>
                                                    </div>
                                                </div>

                                                {campaigns.length > 1 && (
                                                    <div className="pt-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setData('campaign_id', String(camp.id))}
                                                            className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition ${
                                                                isChosen
                                                                    ? `${theme.pillSelected} shadow-xs`
                                                                    : 'bg-white/20 text-white hover:bg-white/30'
                                                            }`}
                                                        >
                                                            {isChosen ? 'Selected for Donation ✓' : 'Contribute to This Campaign'}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Slide indicator dots */}
                        {campaigns.length > 1 && (
                            <div className="flex items-center justify-center gap-1.5">
                                {campaigns.map((camp, idx) => {
                                    const dotTheme = CAMPAIGN_THEMES[idx % CAMPAIGN_THEMES.length];
                                    return (
                                        <button
                                            key={camp.id}
                                            type="button"
                                            onClick={() => handleSlideChange(idx)}
                                            aria-label={`View campaign ${idx + 1}`}
                                            className={`h-2 rounded-full transition-all ${
                                                idx === activeSlide ? `w-6 ${dotTheme.dotActive}` : `w-2 ${dotTheme.dotIdle}`
                                            }`}
                                        />
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}

                {/* DONATION FORM */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* 1. CONTRIBUTION TYPE + CAMPAIGN SELECTION */}
                    <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80 space-y-3">
                        <div className="pb-2 border-b border-slate-100">
                            <h3 className="font-bold text-xs text-slate-900">1. Choose How You Want to Contribute</h3>
                        </div>

                        {/* 3-way Category Tabs */}
                        <div className="grid grid-cols-3 gap-1.5">
                            <button
                                type="button"
                                onClick={() => handleCategorySwitch('money')}
                                className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 ${
                                    data.resource_category === 'money'
                                        ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-700'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                            >
                                <Coins className="w-4 h-4" />
                                <span className="text-[11px] font-bold">Money</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleCategorySwitch('materials')}
                                className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 ${
                                    data.resource_category === 'materials'
                                        ? 'bg-purple-50 border-[#7C3AED] ring-2 ring-purple-500/20 text-[#7C3AED]'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                            >
                                <Package className="w-4 h-4" />
                                <span className="text-[11px] font-bold">Materials</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleCategorySwitch('other_resources')}
                                className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 ${
                                    data.resource_category === 'other_resources'
                                        ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20 text-emerald-700'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                            >
                                <Gift className="w-4 h-4" />
                                <span className="text-[11px] font-bold">Other</span>
                            </button>
                        </div>

                        {/* Campaign Selector Dropdown */}
                        {campaigns.length > 0 && (
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Select Campaign to Contribute To
                                </label>
                                <select
                                    value={data.campaign_id}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setData('campaign_id', val);
                                        const idx = campaigns.findIndex((c) => String(c.id) === val);
                                        if (idx >= 0) setActiveSlide(idx);
                                    }}
                                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-rose-500"
                                >
                                    {campaigns.map((camp) => (
                                        <option key={camp.id} value={camp.id}>
                                            {camp.title} (Goal: ZMW {Number(camp.target_amount_zmw || 0).toLocaleString()})
                                        </option>
                                    ))}
                                    <option value="">General Mwezi Dignity Fund</option>
                                </select>
                                {errors.campaign_id && (
                                    <p className="text-[11px] text-rose-600 mt-1">{errors.campaign_id}</p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 2A. MONEY DONATION FLOW */}
                    {data.resource_category === 'money' && (
                        <>
                            <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80 space-y-3">
                                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                                    <h3 className="font-bold text-xs text-slate-900">2. Select Sponsorship Amount</h3>
                                    <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">
                                        ~{girlsSupported} {girlsSupported === 1 ? 'Girl' : 'Girls'} Supported
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    {presetTiers.map((tier) => {
                                        const isSelected = !isCustomAmount && Number(data.amount_zmw) === tier.amount;
                                        return (
                                            <div
                                                key={tier.type}
                                                onClick={() => handleSelectTier(tier)}
                                                className={`p-3 rounded-2xl border transition cursor-pointer flex items-start justify-between ${
                                                    isSelected
                                                        ? 'bg-rose-50/70 border-rose-500 ring-2 ring-rose-500/20'
                                                        : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-50'
                                                }`}
                                            >
                                                <div className="space-y-0.5 pr-2">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="font-bold text-xs text-slate-900">{tier.title}</span>
                                                        <span className="text-[10px] font-semibold text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded-full">
                                                            {tier.girls} {tier.girls === 1 ? 'girl' : 'girls'}
                                                        </span>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 leading-tight">{tier.desc}</p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <span className="text-xs font-black text-slate-900 block">K{tier.amount}</span>
                                                    <span className="text-[9px] text-slate-400 font-medium">ZMW</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Custom Amount */}
                                <div
                                    onClick={handleSelectCustom}
                                    className={`p-3 rounded-2xl border transition cursor-pointer space-y-2 ${
                                        isCustomAmount
                                            ? 'bg-rose-50/70 border-rose-500 ring-2 ring-rose-500/20'
                                            : 'bg-slate-50/60 border-slate-200/80 hover:bg-slate-50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center space-x-2">
                                            <span className="font-bold text-xs text-slate-900">Enter Your Own Amount</span>
                                            <span className="text-[9px] font-bold uppercase tracking-wider text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                                                Custom
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-bold text-slate-500">Min K10</span>
                                    </div>

                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 font-bold text-xs">
                                            ZMW
                                        </div>
                                        <input
                                            type="number"
                                            min="10"
                                            step="1"
                                            value={customAmountInput}
                                            onFocus={handleSelectCustom}
                                            onChange={handleCustomAmountChange}
                                            placeholder="Enter amount in Kwacha"
                                            className="w-full pl-12 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                                        />
                                    </div>

                                    <div className="flex items-center gap-1.5 flex-wrap pt-1">
                                        <span className="text-[10px] text-slate-500 font-semibold mr-1">Quick Add:</span>
                                        {[50, 100, 250, 500, 1000].map((amt) => (
                                            <button
                                                type="button"
                                                key={amt}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleQuickAmountChip(amt);
                                                }}
                                                className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition active:scale-95 shadow-2xs"
                                            >
                                                +K{amt}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Lenco Payment Method */}
                            <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80 space-y-3">
                                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                                    <h3 className="font-bold text-xs text-slate-900">3. Lenco Online Payment Method</h3>
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center space-x-1">
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>BroadPay Verified</span>
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setData('payment_method', 'broadpay_momo')}
                                        className={`p-2.5 rounded-2xl border text-left flex items-center space-x-2 transition ${
                                            data.payment_method === 'broadpay_momo'
                                                ? 'bg-rose-50/70 border-rose-500 ring-2 ring-rose-500/20 text-rose-900'
                                                : 'bg-slate-50 border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <Smartphone className="w-4 h-4 text-rose-600 shrink-0" />
                                        <div>
                                            <span className="block text-xs font-bold leading-tight">Mobile Money</span>
                                            <span className="text-[9px] text-slate-500">Airtel • MTN • Zamtel</span>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setData('payment_method', 'broadpay_card')}
                                        className={`p-2.5 rounded-2xl border text-left flex items-center space-x-2 transition ${
                                            data.payment_method === 'broadpay_card'
                                                ? 'bg-rose-50/70 border-rose-500 ring-2 ring-rose-500/20 text-rose-900'
                                                : 'bg-slate-50 border-slate-200 text-slate-600'
                                        }`}
                                    >
                                        <CreditCard className="w-4 h-4 text-slate-700 shrink-0" />
                                        <div>
                                            <span className="block text-xs font-bold leading-tight">Debit / Card</span>
                                            <span className="text-[9px] text-slate-500">Visa • Mastercard 3DS</span>
                                        </div>
                                    </button>
                                </div>

                                <div>
                                    <div className="flex justify-between items-center mb-1">
                                        <label className="text-[11px] font-bold text-slate-700">
                                            {data.payment_method === 'broadpay_momo' ? 'Zambian Mobile Money Number' : 'Contact Phone Number'}
                                        </label>
                                        {networkBadge && (
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold shadow-2xs ${networkBadge.color}`}>
                                                {networkBadge.name}
                                            </span>
                                        )}
                                    </div>
                                    <input
                                        type="tel"
                                        value={data.donor_phone}
                                        onChange={(e) => setData('donor_phone', e.target.value)}
                                        placeholder="e.g. 0971234567 or 0961234567"
                                        required={data.payment_method === 'broadpay_momo'}
                                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                                    />
                                    <p className="text-[10px] text-slate-400 mt-1">
                                        {data.payment_method === 'broadpay_momo'
                                            ? 'A prompt will appear instantly on this phone to enter your PIN.'
                                            : 'For receipt SMS updates and transaction security.'}
                                    </p>
                                </div>
                            </div>
                        </>
                    )}

                    {/* 2B. PHYSICAL MATERIALS OR OTHER RESOURCES FLOW */}
                    {isPhysicalDonation && (
                        <>
                            <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80 space-y-3">
                                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                                    <h3 className="font-bold text-xs text-slate-900">
                                        {data.resource_category === 'materials'
                                            ? '2. Select Physical Materials to Donate'
                                            : '2. Select Resource to Contribute'}
                                    </h3>
                                    <span className="text-[10px] font-bold text-[#7C3AED] bg-purple-50 px-2 py-0.5 rounded-full">
                                        Hub Verified
                                    </span>
                                </div>

                                {data.resource_category === 'materials' ? (
                                    <div className="space-y-2.5">
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                Material Type
                                            </label>
                                            <select
                                                value={selectedMaterialPreset}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSelectedMaterialPreset(val);
                                                    const opt = MATERIAL_OPTIONS.find((m) => m.label === val);
                                                    setData((prev) => ({
                                                        ...prev,
                                                        item_description: val === 'Other Physical Material' ? customMaterialText : val,
                                                        unit: opt?.defaultUnit || prev.unit,
                                                    }));
                                                }}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-purple-500"
                                            >
                                                {MATERIAL_OPTIONS.map((opt) => (
                                                    <option key={opt.label} value={opt.label}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {selectedMaterialPreset === 'Other Physical Material' && (
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                    Specify Material
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={customMaterialText}
                                                    onChange={(e) => {
                                                        setCustomMaterialText(e.target.value);
                                                        setData('item_description', e.target.value);
                                                    }}
                                                    placeholder="e.g. Cotton menstrual cloth kits"
                                                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs"
                                                />
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2.5">
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                Resource Type
                                            </label>
                                            <select
                                                value={selectedOtherPreset}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    setSelectedOtherPreset(val);
                                                    const opt = OTHER_RESOURCE_OPTIONS.find((o) => o.label === val);
                                                    setData((prev) => ({
                                                        ...prev,
                                                        item_description: val === 'Other Resource' ? customOtherText : val,
                                                        unit: opt?.defaultUnit || prev.unit,
                                                    }));
                                                }}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-emerald-500"
                                            >
                                                {OTHER_RESOURCE_OPTIONS.map((opt) => (
                                                    <option key={opt.label} value={opt.label}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {selectedOtherPreset === 'Other Resource' && (
                                            <div>
                                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                    Describe Resource
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={customOtherText}
                                                    onChange={(e) => {
                                                        setCustomOtherText(e.target.value);
                                                        setData('item_description', e.target.value);
                                                    }}
                                                    placeholder="e.g. Solar lamps for school washrooms"
                                                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs"
                                                />
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Quantity</label>
                                        <input
                                            type="number"
                                            min="1"
                                            required
                                            value={data.quantity}
                                            onChange={(e) => setData('quantity', e.target.value)}
                                            className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-bold text-slate-900"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit</label>
                                        <select
                                            value={data.unit}
                                            onChange={(e) => setData('unit', e.target.value)}
                                            className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800"
                                        >
                                            <option value="packs">Packs</option>
                                            <option value="kits">Kits</option>
                                            <option value="boxes">Boxes</option>
                                            <option value="pieces">Pieces</option>
                                            <option value="bars">Bars</option>
                                            <option value="copies">Copies</option>
                                            <option value="sets">Sets</option>
                                            <option value="sessions">Sessions</option>
                                            <option value="trips">Trips</option>
                                            <option value="items">Items</option>
                                        </select>
                                    </div>
                                </div>
                                {errors.item_description && (
                                    <p className="text-[11px] text-rose-600">{errors.item_description}</p>
                                )}
                            </div>

                            {/* 3. NEAREST HUB / SCHOOL / NGO DROP-OFF SUGGESTION */}
                            <div className="bg-white rounded-3xl p-4 shadow-xs border border-purple-200/80 space-y-3">
                                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                    <div>
                                        <h3 className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-[#7C3AED]" />
                                            <span>3. Drop-Off Hub / School / NGO</span>
                                        </h3>
                                        <p className="text-[10px] text-slate-500 mt-0.5">
                                            We suggest the nearest verified drop-off point. Once dropped off, they confirm receipt to sync to the database.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleLocateNearestHub}
                                        disabled={locating}
                                        className="flex-1 py-2 px-3 rounded-2xl bg-purple-50 hover:bg-purple-100 text-[#7C3AED] font-bold text-[11px] flex items-center justify-center gap-1.5 border border-purple-200 transition active:scale-95 disabled:opacity-60"
                                    >
                                        {locating ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Navigation className="w-3.5 h-3.5" />
                                        )}
                                        <span>{locating ? 'Locating...' : 'Suggest Nearest Hub'}</span>
                                    </button>

                                    {availableProvinces.length > 0 && (
                                        <select
                                            value={provinceFilter}
                                            onChange={(e) => {
                                                setProvinceFilter(e.target.value);
                                                setUserCoords(null);
                                            }}
                                            className="flex-1 py-2 px-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700"
                                        >
                                            <option value="">All Provinces</option>
                                            {availableProvinces.map((prov) => (
                                                <option key={prov} value={prov}>
                                                    {prov}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>

                                {locationError && (
                                    <p className="text-[10.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-1.5">
                                        {locationError}
                                    </p>
                                )}

                                {rankedHubs.length === 0 ? (
                                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-500">
                                        No verified hubs are registered yet. Your pledge will be coordinated by the Mwezi team.
                                    </div>
                                ) : (
                                    <>
                                        {/* Highlighted Suggested / Selected Hub Card */}
                                        {selectedHub && (
                                            <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-3 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-1.5">
                                                        <Building2 className="w-4 h-4 text-[#7C3AED] shrink-0" />
                                                        <span className="text-xs font-bold text-[#2D2638]">
                                                            {selectedHub.organization_name}
                                                        </span>
                                                    </div>
                                                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-[#7C3AED] text-white">
                                                        {selectedHub.distanceKm !== null
                                                            ? `Nearest • ${selectedHub.distanceKm.toFixed(1)} km`
                                                            : selectedHub.id === nearestHub?.id
                                                            ? 'Suggested Drop-Off'
                                                            : (selectedHub.hub_type || 'Hub').replace(/_/g, ' ')}
                                                    </span>
                                                </div>

                                                <p className="text-[11px] text-[#5E546B]">
                                                    {[selectedHub.address, selectedHub.district, selectedHub.province].filter(Boolean).join(', ')}
                                                </p>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-[#6E637C] pt-0.5">
                                                    {selectedHub.operating_hours && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <Clock className="w-3 h-3 text-[#7C3AED]" />
                                                            {selectedHub.operating_hours}
                                                        </span>
                                                    )}
                                                    {selectedHub.contact_phone && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <Phone className="w-3 h-3 text-[#7C3AED]" />
                                                            {selectedHub.contact_phone}
                                                        </span>
                                                    )}
                                                    {getHubMapsUrl(selectedHub) && (
                                                        <a
                                                            href={getHubMapsUrl(selectedHub)}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1 font-bold text-[#7C3AED] hover:underline"
                                                        >
                                                            <span>Directions</span>
                                                            <ExternalLink className="w-3 h-3" />
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Hub Selector Dropdown */}
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                                Drop-Off Hub / School / NGO
                                            </label>
                                            <select
                                                value={data.target_hub_id}
                                                onChange={(e) => setData('target_hub_id', e.target.value)}
                                                required={data.resource_category === 'materials'}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-purple-500"
                                            >
                                                {filteredHubs.map((hub) => (
                                                    <option key={hub.id} value={hub.id}>
                                                        {hub.organization_name} — {hub.district || hub.province}
                                                        {hub.distanceKm !== null ? ` (${hub.distanceKm.toFixed(1)} km)` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                            {errors.target_hub_id && (
                                                <p className="text-[11px] text-rose-600 mt-1">{errors.target_hub_id}</p>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        </>
                    )}

                    {/* 4. DONOR DETAILS */}
                    <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80 space-y-3">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                            <h3 className="font-bold text-xs text-slate-900">4. Donor Information</h3>
                            {user ? (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                    Autofilled from Account
                                </span>
                            ) : (
                                <span className="text-[10px] font-semibold text-slate-500">Guest Sponsorship</span>
                            )}
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Full Name or Organization (Optional)
                            </label>
                            <input
                                type="text"
                                value={data.donor_name}
                                onChange={(e) => setData('donor_name', e.target.value)}
                                placeholder="Your Name (Leave blank for Anonymous)"
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-rose-500"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Receipt Email Address
                            </label>
                            <input
                                type="email"
                                value={data.donor_email}
                                onChange={(e) => setData('donor_email', e.target.value)}
                                placeholder="Where should we send your confirmation?"
                                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-rose-500"
                                required={!user && !isPhysicalDonation}
                            />
                        </div>

                        {isPhysicalDonation && (
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Contact Phone / WhatsApp (for Hub Drop-Off Coordination)
                                </label>
                                <input
                                    type="tel"
                                    value={data.donor_phone}
                                    onChange={(e) => setData('donor_phone', e.target.value)}
                                    placeholder="e.g. 0971234567"
                                    required
                                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs focus:ring-2 focus:ring-purple-500"
                                />
                            </div>
                        )}

                        {/* Optional Target Hub Allocation for Money donations */}
                        {!isPhysicalDonation && hubs.length > 0 && (
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Allocate Supplies To (Optional)
                                </label>
                                <select
                                    value={data.target_hub_id}
                                    onChange={(e) => setData('target_hub_id', e.target.value)}
                                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium focus:ring-2 focus:ring-rose-500"
                                >
                                    <option value="">Any Verified School Hub in Urgent Need</option>
                                    {hubs.map((hub) => (
                                        <option key={hub.id} value={hub.id}>
                                            {hub.organization_name} ({hub.province})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>

                    {/* SUBMIT BUTTON */}
                    <button
                        type="submit"
                        disabled={processing || !canSubmit}
                        className={`w-full py-3.5 text-white font-bold rounded-3xl text-xs sm:text-sm shadow-md transition flex items-center justify-center space-x-2 active:scale-95 disabled:opacity-50 ${
                            isPhysicalDonation
                                ? 'bg-[#7C3AED] hover:bg-[#6D28D9] shadow-purple-200/70'
                                : 'bg-rose-600 hover:bg-rose-700 shadow-rose-200/70'
                        }`}
                    >
                        {processing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{isPhysicalDonation ? 'Registering Drop-Off...' : 'Connecting to Lenco Gateway...'}</span>
                            </>
                        ) : isPhysicalDonation ? (
                            <>
                                <span>Register Drop-Off at Nearest Hub</span>
                                <ArrowRight className="w-4 h-4" />
                            </>
                        ) : (
                            <>
                                <span>Pay ZMW {Number(data.amount_zmw || 0).toLocaleString()} via Lenco</span>
                                <ArrowRight className="w-4 h-4" />
                            </>
                        )}
                    </button>

                    <div className="flex items-center justify-center space-x-2 text-[10px] text-slate-400 pt-1 text-center">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                            {isPhysicalDonation
                                ? 'Physical drop-offs are verified by the receiving Hub/School/NGO before syncing to the Dignity Roll.'
                                : 'Online payments powered by Lenco by BroadPay (ZMW). 256-Bit SSL Encrypted.'}
                        </span>
                    </div>
                </form>

                {/* RECENT SUPPORTERS HONOR ROLL (Confirmed Money & Hub-Confirmed Materials) */}
                <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-200/80">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2.5">
                        Recent Dignity Champions
                    </h3>
                    <div className="space-y-2">
                        {recentDonations.length === 0 ? (
                            <p className="text-xs text-slate-400 py-1 text-center">
                                Be the first to sponsor a girl today!
                            </p>
                        ) : (
                            recentDonations.map((d) => {
                                const isMoney = !d.resource_category || d.resource_category === 'money';
                                return (
                                    <div
                                        key={d.id}
                                        className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 text-xs border border-slate-100"
                                    >
                                        <div className="min-w-0">
                                            <span className="font-bold text-slate-800 block leading-snug break-words">{d.donor_name}</span>
                                            <p className="text-[10px] text-slate-500 leading-snug break-words">
                                                {isMoney
                                                    ? (d.campaign?.title || (d.donation_type ? d.donation_type.replace(/_/g, ' ') : 'Sponsorship'))
                                                    : `${d.item_description || 'Material Donation'}${d.target_hub?.organization_name ? ` • Verified by ${d.target_hub.organization_name}` : ''}`}
                                            </p>
                                        </div>
                                        <span className={`font-extrabold shrink-0 ${isMoney ? 'text-rose-600' : 'text-[#7C3AED]'}`}>
                                            {isMoney
                                                ? `ZMW ${Number(d.amount_zmw).toLocaleString()}`
                                                : `${d.quantity || 1} ${d.unit || 'items'}`}
                                        </span>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>

            {/* PHYSICAL DROP-OFF PLEDGE CONFIRMATION MODAL */}
            <AppModal
                open={Boolean(activeDropoffPledge)}
                onClose={() => setActiveDropoffPledge(null)}
                title="Drop-Off Pledge Registered"
            >
                {activeDropoffPledge && (
                    <div className="space-y-3.5 text-center">
                        <div className="w-14 h-14 bg-purple-100 text-[#7C3AED] rounded-full flex items-center justify-center mx-auto">
                            <Package className="w-7 h-7" />
                        </div>

                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7C3AED]">
                                Drop-Off Verification Code
                            </p>
                            <p className="font-mono text-lg font-black text-[#2D2638] bg-purple-50 border border-purple-200 rounded-2xl py-2 px-4 inline-block mt-1">
                                {activeDropoffPledge.dropoff_code}
                            </p>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-left space-y-1.5 text-xs">
                            <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Contribution:</span>
                                <span className="font-bold text-slate-900 text-right">
                                    {activeDropoffPledge.quantity} {activeDropoffPledge.unit} · {activeDropoffPledge.item_description}
                                </span>
                            </div>
                            {activeDropoffPledge.campaign_title && (
                                <div className="flex justify-between gap-2">
                                    <span className="text-slate-500">Campaign:</span>
                                    <span className="font-bold text-slate-900 text-right">{activeDropoffPledge.campaign_title}</span>
                                </div>
                            )}
                            {activeDropoffPledge.hub && (
                                <>
                                    <div className="pt-1.5 mt-1.5 border-t border-slate-200">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED] block">
                                            Drop-Off Location
                                        </span>
                                        <p className="font-bold text-slate-900 mt-0.5">
                                            {activeDropoffPledge.hub.organization_name}
                                        </p>
                                        <p className="text-[11px] text-slate-600">
                                            {[activeDropoffPledge.hub.address, activeDropoffPledge.hub.district, activeDropoffPledge.hub.province]
                                                .filter(Boolean)
                                                .join(', ')}
                                        </p>
                                        {activeDropoffPledge.hub.operating_hours && (
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Hours: {activeDropoffPledge.hub.operating_hours}
                                            </p>
                                        )}
                                        {activeDropoffPledge.hub.contact_phone && (
                                            <p className="text-[11px] text-slate-500">
                                                Phone: {activeDropoffPledge.hub.contact_phone}
                                            </p>
                                        )}
                                    </div>
                                    {getHubMapsUrl(activeDropoffPledge.hub) && (
                                        <a
                                            href={getHubMapsUrl(activeDropoffPledge.hub)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-2 w-full py-2 px-3 rounded-xl bg-white border border-purple-200 text-[#7C3AED] font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-purple-50 transition"
                                        >
                                            <MapPin className="w-3.5 h-3.5" />
                                            <span>Open Directions in Google Maps</span>
                                            <ExternalLink className="w-3 h-3" />
                                        </a>
                                    )}
                                </>
                            )}
                        </div>

                        <p className="text-[11px] text-slate-600 leading-relaxed">
                            Share code <strong className="font-mono text-slate-900">{activeDropoffPledge.dropoff_code}</strong> when you drop off your items. Once the Hub/School/NGO confirms receipt, your donation will appear on the Dignity Roll and sync to the database.
                        </p>

                        <button
                            type="button"
                            onClick={() => setActiveDropoffPledge(null)}
                            className="w-full py-3 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold rounded-2xl text-xs transition"
                        >
                            Done
                        </button>
                    </div>
                )}
            </AppModal>

            {/* LIVE LENCO PAYMENT MODAL */}
            <AppModal
                open={Boolean(activePayment) && !widgetOpen}
                onClose={() => {
                    setWidgetOpen(false);
                    setActivePayment(null);
                }}
                title="Lenco Payment Gateway"
            >
                {activePayment && (
                    <div className="space-y-4">
                        <div className="text-center py-1 space-y-3">
                            {verificationStatus === 'completed' ? (
                                <div className="space-y-2">
                                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                                        <CheckCircle2 className="w-10 h-10" />
                                    </div>
                                    <h3 className="font-black text-base text-slate-900">Payment Approved!</h3>
                                    <p className="text-xs text-slate-600 font-medium max-w-xs mx-auto">{verificationMessage}</p>
                                    <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-3 text-left space-y-1 mt-2">
                                        <div className="flex justify-between text-xs font-bold text-emerald-900">
                                            <span>Amount Paid:</span>
                                            <span>ZMW {Number(activePayment.amount || verificationDetails?.amount || 0).toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-[11px] text-emerald-800">
                                            <span>Lenco Reference:</span>
                                            <span className="font-mono">
                                                {activePayment.gateway_transaction_id || verificationDetails?.gateway_transaction_id || activePayment.reference}
                                            </span>
                                        </div>
                                        <div className="flex justify-between text-[11px] text-emerald-800">
                                            <span>Impact:</span>
                                            <span className="font-bold">
                                                ~{verificationDetails?.girls_supported || Math.max(1, Math.floor(activePayment.amount / 150))} schoolgirls supported
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : verificationStatus === 'failed' ? (
                                <div className="space-y-2">
                                    <div className="w-14 h-14 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
                                        <AlertCircle className="w-8 h-8" />
                                    </div>
                                    <h3 className="font-bold text-sm text-red-600">Payment Incomplete</h3>
                                    <p className="text-xs text-slate-600">{verificationMessage}</p>
                                </div>
                            ) : verificationStatus === 'widget_ready' ? (
                                <div className="space-y-3">
                                    <div className="w-14 h-14 bg-purple-100 text-[#7C3AED] rounded-full flex items-center justify-center mx-auto">
                                        <Smartphone className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-sm text-slate-900">Lenco Secure Checkout</h3>
                                        <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                                            {verificationMessage || 'Enter your card details in the secure Lenco checkout.'}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-left space-y-1.5 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Amount:</span>
                                            <span className="font-bold text-slate-900">ZMW {Number(activePayment.amount).toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-[10px] text-slate-400">
                                            <span>Reference:</span>
                                            <span className="font-mono">{activePayment.reference}</span>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                                        <div className="absolute inset-0 rounded-full bg-rose-400/20 animate-ping" />
                                        <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center relative z-10">
                                            <Smartphone className="w-6 h-6 animate-pulse" />
                                        </div>
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-sm text-slate-900">
                                            {activePayment.mode === 'widget' ? 'Confirming Your Payment' : 'Check Your Phone'}
                                        </h3>
                                        <p className="text-xs text-slate-600 mt-1 max-w-xs mx-auto leading-relaxed">
                                            {activePayment.mode === 'widget' ? (
                                                'We are confirming your card payment with Lenco.'
                                            ) : (
                                                <>
                                                    Enter your Mobile Money PIN on the prompt sent to{' '}
                                                    <span className="font-bold text-slate-900">{activePayment.phone}</span>.
                                                </>
                                            )}
                                        </p>
                                    </div>
                                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-left space-y-1.5 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Amount:</span>
                                            <span className="font-bold text-slate-900">ZMW {Number(activePayment.amount).toLocaleString()}</span>
                                        </div>
                                        {activePayment.mode !== 'widget' && (
                                            <div className="flex justify-between items-center">
                                                <span className="text-slate-500">Operator:</span>
                                                <span className="font-bold text-slate-800 uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px]">
                                                    {activePayment.operator || 'Mobile Money'}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between text-[10px] text-slate-400">
                                            <span>Reference:</span>
                                            <span className="font-mono">{activePayment.reference}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-center space-x-1.5 text-[11px] text-rose-600 font-semibold pt-1">
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        <span>
                                            {activePayment.mode === 'widget' ? 'Confirming' : 'Waiting for PIN entry'} ({pollSeconds}s)...
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div>
                            {verificationStatus === 'completed' ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActivePayment(null);
                                        window.location.reload();
                                    }}
                                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs shadow-md transition"
                                >
                                    Done &amp; View Dignity Roll
                                </button>
                            ) : verificationStatus === 'failed' ? (
                                <button
                                    type="button"
                                    onClick={() => setActivePayment(null)}
                                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl text-xs transition"
                                >
                                    Close &amp; Try Again
                                </button>
                            ) : verificationStatus === 'widget_ready' ? (
                                <div className="space-y-2">
                                    <button
                                        type="button"
                                        onClick={() => launchLencoWidget(activePayment)}
                                        className="w-full py-3 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold rounded-2xl text-xs shadow-sm transition"
                                    >
                                        Open Lenco Checkout
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActivePayment(null)}
                                        className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-2xl text-xs transition"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setActivePayment(null)}
                                    className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium rounded-2xl text-xs transition"
                                >
                                    Cancel &amp; Close
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </AppModal>
        </MobileAppLayout>
    );
}
