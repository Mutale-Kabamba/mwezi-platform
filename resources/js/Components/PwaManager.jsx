import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Share, WifiOff, X, Smartphone } from 'lucide-react';

const DISMISS_KEY = 'mwezi_pwa_install_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export default function PwaManager() {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [showInstallBanner, setShowInstallBanner] = useState(false);
    const [isIosSafari, setIsIosSafari] = useState(false);
    const [showIosGuide, setShowIosGuide] = useState(false);
    const [isOffline, setIsOffline] = useState(
        typeof navigator !== 'undefined' ? !navigator.onLine : false
    );
    const [swRegistration, setSwRegistration] = useState(null);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const isStandalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            window.navigator.standalone === true;

        if (isStandalone) {
            try {
                window.localStorage.setItem('mwezi_has_used', '1');
            } catch {}
        }

        const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
        const withinCooldown = dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS;

        // Detect iPhone / iPad Safari (which doesn't fire beforeinstallprompt)
        const ua = window.navigator.userAgent || '';
        const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

        if (isIos && isSafari && !isStandalone && !withinCooldown) {
            setIsIosSafari(true);
            const timer = setTimeout(() => setShowInstallBanner(true), 4500);
            return () => clearTimeout(timer);
        }

        // Android / Chrome / Samsung Internet / Pixel / Edge install prompt
        const handleBeforeInstall = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
            if (!isStandalone && !withinCooldown) {
                setShowInstallBanner(true);
            }
        };

        const handleAppInstalled = () => {
            setShowInstallBanner(false);
            setDeferredPrompt(null);
            try {
                window.localStorage.setItem('mwezi_has_used', '1');
            } catch {}
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstall);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    // Online / Offline & Service Worker update listeners
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const onOnline = () => setIsOffline(false);
        const onOffline = () => setIsOffline(true);
        const onSwUpdate = (e) => {
            if (e?.detail) setSwRegistration(e.detail);
        };

        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        window.addEventListener('mwezi:sw-update', onSwUpdate);

        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            window.removeEventListener('mwezi:sw-update', onSwUpdate);
        };
    }, []);

    const handleInstallClick = async () => {
        if (isIosSafari) {
            setShowIosGuide(true);
            return;
        }
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
            setShowInstallBanner(false);
        }
        setDeferredPrompt(null);
    };

    const handleDismissInstall = () => {
        setShowInstallBanner(false);
        setShowIosGuide(false);
        try {
            window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch (_) {
            // ignore storage errors
        }
    };

    const handleApplyUpdate = () => {
        if (swRegistration?.waiting) {
            swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        window.location.reload();
    };

    return (
        <>
            {/* Offline Status Pill */}
            {isOffline && (
                <div className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[100] pointer-events-auto">
                    <div className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#2D2638]/90 backdrop-blur-xl text-white text-[11px] font-medium shadow-lg border border-white/15">
                        <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Offline mode · Saved content available</span>
                    </div>
                </div>
            )}

            {/* Service Worker Update Ready Pill */}
            {swRegistration && (
                <div className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[100] pointer-events-auto">
                    <button
                        type="button"
                        onClick={handleApplyUpdate}
                        className="flex items-center space-x-2 px-4 py-2 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold shadow-lg transition active:scale-95"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>New Mwezi update ready · Tap to refresh</span>
                    </button>
                </div>
            )}

            {/* Subtle Native Install Banner (iPhone / Android / Pixel / Samsung) */}
            {showInstallBanner && !showIosGuide && (
                <div className="fixed top-[max(0.65rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-1.5rem)] max-w-[400px] pointer-events-auto animate-fadeIn">
                    <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-white/92 backdrop-blur-2xl border border-purple-100 shadow-[0_12px_32px_-8px_rgba(92,71,112,0.22)]">
                        <div className="flex items-center space-x-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center shrink-0">
                                <Smartphone className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-[#2D2638] leading-tight">Install Mwezi App</p>
                                <p className="text-[10.5px] text-[#6E637C] leading-snug">
                                    Full-screen, faster &amp; works offline
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center space-x-1 shrink-0">
                            <button
                                type="button"
                                onClick={handleInstallClick}
                                className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-[11px] font-semibold transition active:scale-95"
                            >
                                <Download className="w-3 h-3" />
                                <span>Install</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleDismissInstall}
                                aria-label="Dismiss install banner"
                                className="p-1.5 rounded-full text-[#8A7F99] hover:text-[#2D2638] hover:bg-slate-100 transition"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* iPhone / iPad Safari Add-to-Home-Screen Guide Sheet */}
            {showIosGuide && (
                <div className="fixed inset-0 z-[110] flex items-end justify-center bg-[#2D2638]/40 backdrop-blur-xs p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                    <div className="w-full max-w-[400px] rounded-[28px] bg-white/95 backdrop-blur-2xl border border-white p-5 shadow-2xl space-y-3.5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 rounded-xl bg-purple-50 text-[#7C3AED] flex items-center justify-center">
                                    <Share className="w-4 h-4" />
                                </div>
                                <h3 className="text-sm font-bold text-[#2D2638]">Add Mwezi to iPhone</h3>
                            </div>
                            <button
                                type="button"
                                onClick={handleDismissInstall}
                                className="p-1.5 rounded-full text-[#8A7F99] hover:bg-slate-100"
                                aria-label="Close"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <ol className="space-y-2 text-xs text-[#5E546B] leading-relaxed">
                            <li className="flex items-start space-x-2">
                                <span className="w-5 h-5 rounded-full bg-purple-50 text-[#7C3AED] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                                <span>Tap the <strong>Share</strong> icon in Safari&apos;s bottom toolbar.</span>
                            </li>
                            <li className="flex items-start space-x-2">
                                <span className="w-5 h-5 rounded-full bg-purple-50 text-[#7C3AED] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                                <span>Scroll down and tap <strong>Add to Home Screen</strong>.</span>
                            </li>
                            <li className="flex items-start space-x-2">
                                <span className="w-5 h-5 rounded-full bg-purple-50 text-[#7C3AED] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                                <span>Tap <strong>Add</strong> for full-screen native access anytime.</span>
                            </li>
                        </ol>

                        <button
                            type="button"
                            onClick={handleDismissInstall}
                            className="w-full py-2.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold transition active:scale-95"
                        >
                            Got it
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
