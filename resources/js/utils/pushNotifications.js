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

function getVapidPublicKeySync(explicitKey = '') {
    if (explicitKey) return explicitKey;
    if (typeof document === 'undefined') return '';
    return document.querySelector('meta[name="vapid-public-key"]')?.getAttribute('content') || '';
}

export function isPushSupported() {
    return (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        'serviceWorker' in navigator
    );
}

async function postSubscriptionToServer(sub) {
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
    return res.ok;
}

/**
 * Must be called directly inside a user tap/click handler so iOS Safari WebKit
 * preserves transient user activation when calling pushManager.subscribe().
 * Zero pre-subscribe network fetches are performed before subscribe()!
 */
export async function enablePushNotifications(explicitVapidKey = '') {
    if (!isPushSupported()) {
        return { ok: false, reason: 'unsupported' };
    }

    const vapidKey = getVapidPublicKeySync(explicitVapidKey);

    // 1. Request permission immediately inside user gesture
    const permission =
        Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();

    if (permission !== 'granted') {
        return { ok: false, reason: permission };
    }

    try {
        const reg =
            (await navigator.serviceWorker.getRegistration('/')) ||
            (await navigator.serviceWorker.ready);

        if (!('PushManager' in window) || !reg?.pushManager) {
            return { ok: false, reason: 'push_manager_unavailable' };
        }

        let keyToUse = vapidKey;
        if (!keyToUse) {
            const keyRes = await fetch('/notifications/vapid-public-key', {
                headers: { Accept: 'application/json' },
            });
            const keyData = keyRes.ok ? await keyRes.json() : null;
            keyToUse = keyData?.public_key || '';
        }

        if (!keyToUse) {
            return { ok: false, reason: 'missing_vapid_key' };
        }

        const serverKeyBytes = urlBase64ToUint8Array(keyToUse);
        let sub = await reg.pushManager.getSubscription();

        if (
            sub &&
            sub.options?.applicationServerKey &&
            !uint8Equal(sub.options.applicationServerKey, serverKeyBytes)
        ) {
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

        const saved = await postSubscriptionToServer(sub);
        if (saved) {
            try {
                window.localStorage.setItem('mwezi_push_enabled', '1');
                window.sessionStorage.setItem('mwezi_push_synced_v3', '1');
            } catch {}
            return { ok: true, subscribed: true };
        }

        return { ok: false, reason: 'server_save_failed' };
    } catch (err) {
        return {
            ok: false,
            reason: 'subscribe_error',
            message: err?.message || 'Tap again in the installed Home Screen app to activate alerts.',
        };
    }
}

/**
 * Inspects & syncs this device's real PushManager subscription on mount.
 * Returns:
 * - 'subscribed': Device has an active PushManager endpoint synced to server
 * - 'needs_gesture': OS permission is 'granted', but iOS Safari requires 1 user tap to create PushSubscription
 * - 'default' | 'denied' | 'unsupported'
 */
export async function syncExistingPushSubscription(userId, force = false, explicitVapidKey = '') {
    if (!userId || !isPushSupported()) return 'unsupported';

    const perm = Notification.permission;
    if (perm !== 'granted') {
        return perm; // 'default' or 'denied'
    }

    try {
        const reg =
            (await navigator.serviceWorker.getRegistration('/')) ||
            (await navigator.serviceWorker.ready);

        // Trigger background SW script update check without blocking
        reg?.update?.().catch(() => {});

        if (!('PushManager' in window) || !reg?.pushManager) {
            return 'unsupported';
        }

        const vapidKey = getVapidPublicKeySync(explicitVapidKey);
        if (!vapidKey) return 'subscribed';

        const serverKeyBytes = urlBase64ToUint8Array(vapidKey);
        let sub = await reg.pushManager.getSubscription();

        if (
            sub &&
            sub.options?.applicationServerKey &&
            !uint8Equal(sub.options.applicationServerKey, serverKeyBytes)
        ) {
            try {
                await sub.unsubscribe();
            } catch {}
            sub = null;
        }

        if (!sub) {
            // Works silently on Android Chrome; throws NotAllowedError on iOS Safari until user taps once
            try {
                sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: serverKeyBytes,
                });
            } catch {
                return 'needs_gesture';
            }
        }

        const sessionKey = `mwezi_push_synced_v3_${userId}`;
        let alreadySynced = false;
        if (!force) {
            try {
                alreadySynced = window.sessionStorage.getItem(sessionKey) === '1';
            } catch {}
        }

        if (!alreadySynced) {
            const ok = await postSubscriptionToServer(sub);
            if (ok) {
                try {
                    window.sessionStorage.setItem(sessionKey, '1');
                } catch {}
            }
        }

        return 'subscribed';
    } catch {
        return 'needs_gesture';
    }
}

/**
 * Updates or clears the installed PWA Home Screen number badge (iOS & Android)
 * AND closes read notifications in the OS notification tray so Android launcher badges clear immediately.
 */
export async function syncAppBadgeAndNotifications(unreadCount = 0, connectionGroup = null) {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;

    const count = Math.max(0, Number(unreadCount) || 0);

    // 1. Update/clear Home Screen app icon badge via W3C Badging API (iOS 16.4+ & Android)
    try {
        if (count === 0 && 'clearAppBadge' in navigator) {
            await navigator.clearAppBadge();
        } else if (count > 0 && 'setAppBadge' in navigator) {
            await navigator.setAppBadge(count);
        }
    } catch {}

    // 2. Dismiss read notifications from OS tray & sync SW badge state
    try {
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration('/');
            if (reg) {
                if ('getNotifications' in reg) {
                    const chatTypes = ['chat_message', 'media_message', 'support_request', 'request_response', 'check_in'];
                    const activeNotifs = await reg.getNotifications();
                    for (const n of activeNotifs) {
                        const nGroup = n.data?.connectionGroup || '';
                        const nType = n.data?.type || 'chat_message';
                        if ((count === 0 && chatTypes.includes(nType)) || (connectionGroup && nGroup === connectionGroup)) {
                            n.close();
                        }
                    }
                }
                if (reg.active) {
                    reg.active.postMessage({
                        type: 'SYNC_APP_BADGE',
                        count,
                        connectionGroup,
                    });
                }
            }
        }
    } catch {}
}

export async function sendTestPushAlert(explicitVapidKey = '') {
    const synced = await enablePushNotifications(explicitVapidKey);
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
