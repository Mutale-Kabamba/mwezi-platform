<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="theme-color" content="#F8EAE6">
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F8EAE6">
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#2D2638">
        <meta name="color-scheme" content="light">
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

        <title inertia>{{ config('app.name', 'Mwezi Platform') }}</title>

        <!-- PWA Manifest & Multi-Device Icons (iPhone, iPad, Samsung, Pixel, Android) -->
        <link rel="manifest" href="/manifest.json">
        <link rel="icon" type="image/svg+xml" href="/favicon.svg">
        <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
        <link rel="icon" type="image/png" sizes="512x512" href="/icons/icon-512.png">
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png">
        <link rel="apple-touch-icon" sizes="167x167" href="/icons/icon-167.png">
        <link rel="apple-touch-icon" sizes="152x152" href="/icons/icon-152.png">

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />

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
