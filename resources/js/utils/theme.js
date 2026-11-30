let systemMediaListener = null;

export function resolveIsDark(theme) {
    if (theme === 'dark') return true;
    if (theme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
}

export function applyAppearance({ theme = 'light', font_size = 'medium' } = {}) {
    if (typeof document === 'undefined') return;

    const normalizedTheme = ['light', 'dark', 'system'].includes(theme) ? theme : 'light';
    const isDark = resolveIsDark(normalizedTheme);
    const root = document.documentElement;

    root.classList.toggle('dark', isDark);
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.dataset.themePref = normalizedTheme;

    const sizeMap = { small: '94%', medium: '100%', large: '110%' };
    if (font_size && sizeMap[font_size]) {
        root.style.fontSize = sizeMap[font_size];
    }

    // Update browser status-bar theme-color
    const themeMeta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (themeMeta) {
        themeMeta.setAttribute('content', isDark ? '#14101D' : '#F8EAE6');
    }

    try {
        localStorage.setItem('mwezi_theme', normalizedTheme);
        if (font_size) {
            localStorage.setItem('mwezi_font_size', font_size);
        }
    } catch {
        // Ignore private browsing storage restrictions
    }

    // Bind live OS system-theme listener when set to 'system'
    if (typeof window !== 'undefined' && window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        if (systemMediaListener) {
            mq.removeEventListener?.('change', systemMediaListener);
            systemMediaListener = null;
        }
        if (normalizedTheme === 'system') {
            systemMediaListener = () => {
                const nowDark = mq.matches;
                root.classList.toggle('dark', nowDark);
                root.dataset.theme = nowDark ? 'dark' : 'light';
            };
            mq.addEventListener?.('change', systemMediaListener);
        }
    }
}
