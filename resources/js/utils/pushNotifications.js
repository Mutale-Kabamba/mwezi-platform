function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

function uint8Equal(a, b) {
    if (!a || !b || a.byteLength !== b.byteLength) return false;
    const ua = new Uint8Array(a);
    const ub = new Uint8Array(b);
    for (let i = 0; i < ua.length; i++) {
        if (ua[i] !== ub[i]) return false;
    }
    return true;
}

function csrfToken() {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';
}

export function isPushSupported() {
    return (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        'serviceWorker' in navigator
    );
}

async function registerPushManagerSubscription() {
    const reg = await navigator.serviceWorker.ready;
    try {
        await reg.update();
    } catch {}

    if (!('PushManager' in window) || !reg.pushManager) {
        return { ok: true, localOnly: true };
    }

    const keyRes = await fetch('/notifications/vapid-public-key', {
        headers: { Accept: 'application/json' },
    });
    if (!keyRes.ok) {
        return { ok: true, localOnly: true };
    }
    const keyData = await keyRes.json();
    if (!keyData?.public_key) {
        return { ok: true, localOnly: true };
    }

    const serverKeyBytes = urlBase64ToUint8Array(keyData.public_key);
    let sub = await reg.pushManager.getSubscription();

    // If an old subscription exists with a different VAPID applicationServerKey, replace it cleanly
    if (sub && sub.options?.applicationServerKey && !uint8Equal(sub.options.applicationServerKey, serverKeyBytes)) {
        try {
            await sub.unsubscribe();
        } catch {}
        sub = null;
    }

    if (!sub) {
        sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: serverKeyBytes,
        });
    }

    const subJson = sub.toJSON();
    const res = await fetch('/notifications/push-subscribe', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': csrfToken(),
        },
        body: JSON.stringify({
            endpoint: subJson.endpoint,
            keys: subJson.keys || {},
            contentEncoding:
                (typeof PushManager !== 'undefined' &&
                    PushManager.supportedContentEncodings &&
                    PushManager.supportedContentEncodings[0]) ||
                'aes128gcm',
        }),
    });

    return { ok: res.ok, subscribed: res.ok };
}

export async function enablePushNotifications() {
    if (!isPushSupported()) {
        return { ok: false, reason: 'unsupported' };
    }

    const permission =
        Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();

    if (permission !== 'granted') {
        return { ok: false, reason: permission };
    }

    try {
        const result = await registerPushManagerSubscription();
        try {
            window.localStorage.setItem('mwezi_push_enabled', '1');
            window.sessionStorage.setItem('mwezi_push_synced_v2', '1');
        } catch {}
        return { ok: true, ...result };
    } catch {
        try {
            window.localStorage.setItem('mwezi_push_enabled', '1');
        } catch {}
        return { ok: true, localOnly: true };
    }
}

/**
 * Automatically register/refresh PushManager subscription for installed PWA users
 * who have already granted Notification permission (so closed-app push alerts work immediately).
 */
export async function syncExistingPushSubscription(userId, force = false) {
    if (!userId || !isPushSupported()) return false;
    if (Notification.permission !== 'granted') return false;

    const sessionKey = `mwezi_push_synced_v2_${userId}`;
    if (!force) {
        try {
            if (window.sessionStorage.getItem(sessionKey) === '1') {
                return true;
            }
        } catch {}
    }

    try {
        const res = await registerPushManagerSubscription();
        if (res.subscribed) {
            try {
                window.sessionStorage.setItem(sessionKey, '1');
            } catch {}
            return true;
        }
    } catch {
        // Ignore transient offline errors
    }
    return false;
}

export async function sendTestPushAlert() {
    const synced = await enablePushNotifications();
    if (!synced.ok) return synced;

    const res = await fetch('/notifications/test-push', {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-TOKEN': csrfToken(),
        },
    });
    if (!res.ok) return { ok: false };
    return { ok: true, ...(await res.json()) };
}

export async function showServiceWorkerNotification(payload) {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    try {
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.ready;
            if (reg.active) {
                reg.active.postMessage({
                    type: 'SHOW_LOCAL_NOTIFICATION',
                    payload,
                });
                return;
            }
        }
        new Notification(payload.title || 'Mwezi', {
            body: payload.body || 'You have a new update.',
            icon: '/icons/icon-192.png',
        });
    } catch {}
}
