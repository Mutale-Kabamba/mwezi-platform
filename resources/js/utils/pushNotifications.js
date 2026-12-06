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

export async function enablePushNotifications() {
    if (!isPushSupported()) {
        return { ok: false, reason: 'unsupported' };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        return { ok: false, reason: permission };
    }

    try {
        const reg = await navigator.serviceWorker.ready;
        if ('PushManager' in window && reg.pushManager) {
            const keyRes = await fetch('/notifications/vapid-public-key', {
                headers: { Accept: 'application/json' },
            });
            const keyData = await keyRes.json();

            if (keyData?.public_key) {
                let sub = await reg.pushManager.getSubscription();
                if (!sub) {
                    sub = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: urlBase64ToUint8Array(keyData.public_key),
                    });
                }

                const subJson = sub.toJSON();
                await fetch('/notifications/push-subscribe', {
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
                            (PushManager.supportedContentEncodings && PushManager.supportedContentEncodings[0]) ||
                            'aes128gcm',
                    }),
                });
            }
        }

        try {
            window.localStorage.setItem('mwezi_push_enabled', '1');
        } catch {}

        return { ok: true };
    } catch (err) {
        // Even if PushManager gateway subscription fails on local HTTP/offline, OS Notification permission is granted for SW local alerts
        try {
            window.localStorage.setItem('mwezi_push_enabled', '1');
        } catch {}
        return { ok: true, localOnly: true };
    }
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
