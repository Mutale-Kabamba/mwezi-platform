import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/**
 * Material 3 semantic color roles, resolved at runtime from CSS custom
 * properties in resources/css/app.css (light + html.dark schemes).
 * Stored as RGB channels so Tailwind opacity modifiers (e.g. bg-m3-primary/10) work.
 */
const m3Role = (name) => `rgb(var(--m3-${name}) / <alpha-value>)`;
const m3Roles = [
    'primary', 'on-primary', 'primary-container', 'on-primary-container',
    'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
    'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container',
    'error', 'on-error', 'error-container', 'on-error-container',
    'surface', 'surface-dim', 'surface-bright',
    'surface-container-lowest', 'surface-container-low', 'surface-container',
    'surface-container-high', 'surface-container-highest',
    'on-surface', 'on-surface-variant', 'outline', 'outline-variant',
    'inverse-surface', 'inverse-on-surface', 'inverse-primary', 'scrim',
];

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
    ],

    theme: {
        extend: {
            colors: {
                mwezi: {
                    // Soft Modern Healthcare & Calming Palette
                    primary: '#FDE2E4',       // Soft Rose Blush (Calming, gentle)
                    primaryLight: '#FFF5F6',  // Airy Blossom White
                    primaryDark: '#F43F5E',   // Vibrant Rose CTA & Indicators
                    secondary: '#EDE8F5',     // Soft Lilac / Lavender Tint
                    secondaryDark: '#9333EA', // Muted Violet for Highlights
                    tertiary: '#702638',      // Deep Burgundy / Wine (High-contrast accessible text & headings)
                    accent: '#FB7185',        // Warm Coral Rose (Primary buttons & badges)
                    accentHover: '#E11D48',   // Deeper Rose for hover states
                    brandText: '#FFFFFF',     // Clean White for high-contrast text
                    mint: '#E6F4F1',          // Gentle Mint / Powder Teal for health & verified status
                    mintDark: '#0D9488',      // Deep Teal for medical icons & trust badges
                    surface: '#FCF9F9',       // Cashmere / Soft Warm Sand Base
                    card: '#FFFFFF',          // Crisp White Card Surface
                    dark: '#1E293B',          // Slate 800 body text (readable, soft)
                    muted: '#64748B',         // Slate 500 for captions & subtitles
                    border: '#F1E5E7',        // Subtle warm border
                    light: '#FAF5F6',         // Off-white pastel base
                },
                m3: Object.fromEntries(m3Roles.map((role) => [role, m3Role(role)])),
            },
            // M3 type scale (roles, not one-off sizes): [size, { lineHeight, letterSpacing, fontWeight }]
            fontSize: {
                'm3-display-s': ['2.25rem', { lineHeight: '2.75rem', letterSpacing: '-0.01em', fontWeight: '700' }],
                'm3-headline-m': ['1.75rem', { lineHeight: '2.25rem', letterSpacing: '-0.01em', fontWeight: '700' }],
                'm3-headline-s': ['1.5rem', { lineHeight: '2rem', letterSpacing: '-0.005em', fontWeight: '700' }],
                'm3-title-l': ['1.375rem', { lineHeight: '1.75rem', fontWeight: '600' }],
                'm3-title-m': ['1rem', { lineHeight: '1.5rem', letterSpacing: '0.009em', fontWeight: '600' }],
                'm3-title-s': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0.006em', fontWeight: '600' }],
                'm3-body-l': ['1rem', { lineHeight: '1.5rem' }],
                'm3-body-m': ['0.875rem', { lineHeight: '1.25rem' }],
                'm3-body-s': ['0.75rem', { lineHeight: '1rem' }],
                'm3-label-l': ['0.875rem', { lineHeight: '1.25rem', letterSpacing: '0.006em', fontWeight: '600' }],
                'm3-label-m': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.03em', fontWeight: '600' }],
                'm3-label-s': ['0.6875rem', { lineHeight: '1rem', letterSpacing: '0.03em', fontWeight: '600' }],
            },
            // M3 Expressive motion (CSS cubic-bezier approximations of the platform spring/easing tokens)
            transitionTimingFunction: {
                'm3-standard': 'cubic-bezier(0.2, 0, 0, 1)',
                'm3-emphasized-decel': 'cubic-bezier(0.05, 0.7, 0.1, 1)',
                'm3-emphasized-accel': 'cubic-bezier(0.3, 0, 0.8, 0.15)',
                'm3-spatial': 'cubic-bezier(0.34, 1.36, 0.64, 1)',
            },
            transitionDuration: {
                'm3-short': '150ms',
                'm3-medium': '300ms',
                'm3-long': '450ms',
            },
            fontFamily: {
                sans: ['Poppins', ...defaultTheme.fontFamily.sans],
                body: ['Poppins', ...defaultTheme.fontFamily.sans],
                heading: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],
            },
            borderRadius: {
                'mwezi': '24px',
                '20': '20px',
                '30': '30px',
                // M3 / M3 Expressive shape scale
                'm3-xs': '4px',
                'm3-sm': '8px',
                'm3-md': '12px',
                'm3-lg': '16px',
                'm3-lg-inc': '20px',
                'm3-xl': '28px',
                'm3-xl-inc': '32px',
                'm3-2xl': '48px',
            },
            boxShadow: {
                'mwezi': '0 10px 30px -5px rgba(112, 38, 56, 0.06), 0 4px 12px -2px rgba(251, 113, 133, 0.08)',
                'mwezi-hover': '0 20px 35px -5px rgba(225, 29, 72, 0.12), 0 8px 16px -4px rgba(112, 38, 56, 0.06)',
                'mwezi-glow': '0 0 25px 0 rgba(251, 113, 133, 0.25)',
                'mwezi-card': '0 4px 20px 0 rgba(0, 0, 0, 0.04)',
                'mwezi-float': '0 14px 34px 0 rgba(112, 38, 56, 0.10)',
            },
        },
    },

    plugins: [forms],
};
