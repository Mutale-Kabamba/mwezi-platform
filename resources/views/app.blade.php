<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#F8EAE6">
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F8EAE6">
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#2D2638">
        <meta name="color-scheme" content="light only">
        <meta name="supported-color-schemes" content="light only">
        <meta name="darkreader-lock">
        <meta name="description" content="Mwezi Platform - Modern Menstrual Health, Dignity & Community Support Platform">
        <meta name="application-name" content="Mwezi">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="default">
        <meta name="apple-mobile-web-app-title" content="Mwezi">
        <meta name="format-detection" content="telephone=no">
        <meta name="msapplication-TileColor" content="#7C3AED">
        <meta name="msapplication-TileImage" content="/icons/icon-144.png">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="vapid-public-key" content="{{ \App\Services\WebPushService::getPublicKey() }}">

        <title inertia>{{ config('app.name', 'Mwezi Platform') }}</title>

        <!-- PWA Manifest & Multi-Device Icons (iPhone, iPad, Samsung, Pixel, Android) -->
        <link rel="manifest" href="/manifest.json">
        <link rel="icon" type="image/svg+xml" href="/favicon.svg">
        <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
        <link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512.png">
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">
        <link rel="apple-touch-icon" sizes="167x167" href="/icons/icon-167.png">
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152.png">

        <!-- Non-blocking Fonts (fast FCP on 4G/3G networks) -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap">
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
        <noscript><link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet"></noscript>

        <!-- Pre-paint Device Capability & Saved Theme Detection (Zero-Flash Dark/Light Mode) -->
        <script>
            (function () {
                try {
                    var nav = navigator || {};
                    var conn = nav.connection || nav.mozConnection || nav.webkitConnection;
                    var lowRam = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 4;
                    var lowCpu = typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4;
                    var saveData = Boolean(conn && (conn.saveData || /(2g|slow-2g)/i.test(conn.effectiveType || '')));
                    if (lowRam || lowCpu || saveData) {
                        document.documentElement.dataset.perfTier = 'lite';
                    }
                    if (saveData) {
                        document.documentElement.dataset.saveData = '1';
                    }

                    var savedTheme = @json(auth()->user()?->appearance_preferences['theme'] ?? null) || localStorage.getItem('mwezi_theme') || 'light';
                    var savedFont = @json(auth()->user()?->appearance_preferences['font_size'] ?? null) || localStorage.getItem('mwezi_font_size') || 'medium';
                    var isDark = savedTheme === 'dark' || (savedTheme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
                    document.documentElement.classList.toggle('dark', isDark);
                    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
                    var sizeMap = { small: '94%', medium: '100%', large: '110%' };
                    if (sizeMap[savedFont]) {
                        document.documentElement.style.fontSize = sizeMap[savedFont];
                    }

                    // Returning / installed users launching '/' while logged out go straight to /login
                    var isAuthenticated = @json(auth()->check());
                    if (isAuthenticated) {
                        localStorage.setItem('mwezi_has_used', '1');
                    } else if (window.location.pathname === '/' && localStorage.getItem('mwezi_has_used') === '1') {
                        window.location.replace('/login');
                    }
                } catch (e) {}
            })();
        </script>

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.jsx', "resources/js/Pages/{$page['component']}.jsx"])
        @inertiaHead
    </head>
    <body class="font-body antialiased bg-[#F8EAE6] text-mwezi-dark min-h-[100dvh] selection:bg-purple-200/60 selection:text-[#2D2638]">
        @inertia

        <script>
            // Register Advanced PWA Service Worker with Update Detection
            if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                    navigator.serviceWorker.register('/sw.js', { scope: '/' })
                        .then((registration) => {
                            if (registration.waiting) {
                                window.dispatchEvent(new CustomEvent('mwezi:sw-update', { detail: registration }));
                            }
                            registration.addEventListener('updatefound', () => {
                                const newWorker = registration.installing;
                                if (!newWorker) return;
                                newWorker.addEventListener('statechange', () => {
                                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                        window.dispatchEvent(new CustomEvent('mwezi:sw-update', { detail: registration }));
                                    }
                                });
                            });
                        })
                        .catch((err) => {
                            console.warn('SW registration error:', err);
                        });
                });
            }
        </script>
    </body>
</html>
