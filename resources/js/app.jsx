import '../css/app.css';
import './bootstrap';

import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { LanguageProvider } from './i18n/LanguageContext';
import PwaManager from './Components/PwaManager';
import { applyAppearance } from './utils/theme';

const appName = import.meta.env.VITE_APP_NAME || 'Mwezi';

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) =>
        resolvePageComponent(
            `./Pages/${name}.jsx`,
            import.meta.glob('./Pages/**/*.jsx'),
        ),
    setup({ el, App, props }) {
        const root = createRoot(el);

        const user = props?.initialPage?.props?.auth?.user;
        if (user && typeof localStorage !== 'undefined') {
            try {
                localStorage.setItem('mwezi_has_used', '1');
            } catch {}
        }
        const initialLocale = user?.preferred_language || 'en';
        const prefs = user?.appearance_preferences || {};
        applyAppearance({
            theme: prefs.theme || (typeof localStorage !== 'undefined' ? localStorage.getItem('mwezi_theme') : 'light') || 'light',
            font_size: prefs.font_size || (typeof localStorage !== 'undefined' ? localStorage.getItem('mwezi_font_size') : 'medium') || 'medium',
        });

        root.render(
            <LanguageProvider initialLocale={initialLocale}>
                <PwaManager />
                <App {...props} />
            </LanguageProvider>
        );
    },
    progress: {
        color: '#7C3AED',
    },
});
