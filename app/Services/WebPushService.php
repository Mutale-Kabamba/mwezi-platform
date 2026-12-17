<?php

namespace App\Services;

use App\Models\ParentChildMessage;
use App\Models\PushSubscription;
use App\Models\TrustedConnection;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

class WebPushService
{
    private const VAPID_STORAGE_PATH = 'vapid_keys.json';

    private const P256_SPKI_PREFIX_HEX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

    /**
     * Get or generate VAPID ECDSA P-256 keypair (with Windows openssl.cnf fallback).
     */
    public static function getVapidKeys(): array
    {
        $envPublic = env('VAPID_PUBLIC_KEY');
        $envPrivate = env('VAPID_PRIVATE_KEY');
        $envPem = env('VAPID_PRIVATE_PEM');

        if ($envPublic && ($envPrivate || $envPem)) {
            return [
                'publicKey' => $envPublic,
                'privateKey' => $envPrivate,
                'privatePem' => $envPem,
            ];
        }

        if (Storage::disk('local')->exists(self::VAPID_STORAGE_PATH)) {
            $decoded = json_decode(Storage::disk('local')->get(self::VAPID_STORAGE_PATH), true);
            if (is_array($decoded) && ! empty($decoded['publicKey']) && ! empty($decoded['privatePem'])) {
                return $decoded;
            }
        }

        $generated = self::generateVapidKeys();
        Storage::disk('local')->put(self::VAPID_STORAGE_PATH, json_encode($generated, JSON_PRETTY_PRINT));

        return $generated;
    }

    public static function getPublicKey(): string
    {
        return self::getVapidKeys()['publicKey'] ?? '';
    }

    /**
     * Queue a live discreet notification for both the in-app heartbeat bridge and closed-app RFC 8291 Web Push.
     */
    public static function notifyUser(
        User $recipient,
        string $title,
        string $body,
        string $url = '/family-connect',
        string $tag = 'mwezi-connect',
        string $type = 'chat_message'
    ): void {
        $discreet = (bool) ($recipient->privacySettings?->receive_discreet_notifications ?? true);

        $typeLabels = [
            'chat_message' => 'Chat Message',
            'media_message' => 'Media Message',
            'support_request' => 'Support Request',
            'request_response' => 'Request Update',
            'check_in' => 'Support Check-In',
            'shared_guide' => 'Shared Guide',
            'community_alert' => 'Community Alert',
            'community_post' => 'Community Post',
            'community_comment' => 'Community Reply',
            'community_like' => 'Community Reaction',
            'cycle_reminder' => 'Daily Check-In',
            'recommended_tip' => 'Recommended For You',
            'system' => 'Notification',
        ];
        $typeLabel = $typeLabels[$type] ?? 'Chat Message';

        $safeTitle = $discreet ? 'Mwezi' : $title;
        $safeBody = $discreet
            ? match ($type) {
                'cycle_reminder' => 'Your Mwezi daily check-in is ready — tap to open.',
                'recommended_tip' => 'New personalized tip waiting in Mwezi — tap to view.',
                'community_post' => 'New post in Mwezi Community — tap to read.',
                'community_comment' => 'New reply on a Mwezi Community post — tap to view.',
                'community_like' => 'Someone reacted to your Mwezi Community post — tap to view.',
                default => str_contains($url, 'family-connect')
                    ? "New {$typeLabel} waiting in Family Connect — tap to open."
                    : "New {$typeLabel} waiting in Mwezi.",
            }
        : $body;

        $unreadCount = 0;
        if (Schema::hasTable('parent_child_messages')) {
            $unreadCount += ParentChildMessage::where('recipient_id', $recipient->id)
                ->whereNull('read_at')
                ->count();
        }
        if (Schema::hasTable('trusted_connections')) {
            $unreadCount += TrustedConnection::where('trusted_user_id', $recipient->id)
                ->where('status', 'pending')
                ->count();
        }
        $badgeCount = max(1, $unreadCount);

        $payload = [
            'id' => uniqid('notif_', true),
            'type' => $type,
            'type_label' => $typeLabel,
            'title' => $safeTitle,
            'body' => $safeBody,
            'url' => $url,
            'tag' => $tag,
            'badge_count' => $badgeCount,
            'created_at' => now()->timestamp,
        ];

        // 1. Store latest notification in Cache for open-app toast + 0-byte SW fallback
        $cacheKey = "live_notifs:user:{$recipient->id}";
        $queue = Cache::get($cacheKey, []);
        if (! is_array($queue)) {
            $queue = [];
        }
        $queue[] = $payload;
        if (count($queue) > 15) {
            $queue = array_slice($queue, -15);
        }
        Cache::put($cacheKey, $queue, now()->addMinutes(60));
        Cache::put("latest_push:user:{$recipient->id}", $payload, now()->addHours(12));

        // 2. Dispatch real RFC 8291 aes128gcm Web Push so closed/backgrounded PWAs wake up and alert immediately
        if (app()->runningUnitTests()) {
            return;
        }

        self::dispatchWebPushToUser($recipient->id, $payload);
    }

    /**
     * Send Web Push packets to all registered PushManager endpoints for a user.
     */
    public static function dispatchWebPushToUser(int $userId, array $payload): int
    {
        $subscriptions = PushSubscription::where('user_id', $userId)->get();
        if ($subscriptions->isEmpty()) {
            return 0;
        }

        $keys = self::getVapidKeys();
        if (empty($keys['privatePem']) || empty($keys['publicKey'])) {
            return 0;
        }

        $payloadJson = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $delivered = 0;

        foreach ($subscriptions as $sub) {
            try {
                $parsed = parse_url($sub->endpoint);
                if (empty($parsed['scheme']) || empty($parsed['host'])) {
                    continue;
                }
                $audience = $parsed['scheme'].'://'.$parsed['host'].(! empty($parsed['port']) ? ':'.$parsed['port'] : '');
                $jwt = self::createVapidJwt($audience, $keys['privatePem']);
                if (! $jwt) {
                    continue;
                }

                // Omit Topic header so Apple APNs (web.push.apple.com) never rejects with 400 BadWebPushTopic
                // and Android FCM treats each message as a fresh heads-up alert instead of silently replacing in shade
                $headers = [
                    'TTL: 86400',
                    'Urgency: high',
                    'Authorization: vapid t='.$jwt.', k='.$keys['publicKey'],
                ];

                $bodyBytes = '';
                if (! empty($sub->public_key) && ! empty($sub->auth_token) && $payloadJson !== false) {
                    $encrypted = self::encryptPayload($payloadJson, $sub->public_key, $sub->auth_token);
                    if ($encrypted !== null) {
                        $bodyBytes = $encrypted;
                        $headers[] = 'Content-Type: application/octet-stream';
                        $headers[] = 'Content-Encoding: aes128gcm';
                    } else {
                        Log::warning('WebPush payload encryption returned null; sending 0-byte wake push', [
                            'user_id' => $userId,
                            'host' => $parsed['host'],
                        ]);
                    }
                }

                $headers[] = 'Content-Length: '.strlen($bodyBytes);

                [$status, $responseBody] = self::sendCurlPush($sub->endpoint, $headers, $bodyBytes);

                if (in_array($status, [404, 410], true)) {
                    $sub->delete();
                } elseif ($status >= 200 && $status < 300) {
                    $sub->update(['last_notified_at' => now()]);
                    $delivered++;
                } elseif ($status === 0 || $status >= 400) {
                    Log::warning('WebPush endpoint rejected or failed push', [
                        'status' => $status,
                        'host' => $parsed['host'],
                        'body' => substr((string) $responseBody, 0, 250),
                    ]);
                }
            } catch (\Throwable $e) {
                // Gracefully ignore transient network failures
            }
        }

        return $delivered;
    }

    /**
     * RFC 8291 + RFC 8188 (aes128gcm) Web Push Payload Encryption.
     * Enables Chrome, Edge, Firefox, and iOS Safari PWAs to display full push alerts while completely closed.
     */
    public static function encryptPayload(
        string $plaintext,
        string $userPublicKeyBase64Url,
        string $userAuthBase64Url
    ): ?string {
        if (! function_exists('openssl_pkey_derive') || ! function_exists('hash_hkdf')) {
            return null;
        }

        $uaPublic = self::base64UrlDecode($userPublicKeyBase64Url);
        $authSecret = self::base64UrlDecode($userAuthBase64Url);

        if (strlen($uaPublic) !== 65 || $uaPublic[0] !== "\x04" || strlen($authSecret) < 16) {
            return null;
        }

        $config = [
            'curve_name' => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC,
        ];
        $opensslCnf = self::detectWindowsOpensslCnf();
        if ($opensslCnf) {
            $config['config'] = $opensslCnf;
        }

        $asPrivKey = @openssl_pkey_new($config);
        if (! $asPrivKey) {
            return null;
        }

        $asDetails = @openssl_pkey_get_details($asPrivKey);
        if (empty($asDetails['ec']['x']) || empty($asDetails['ec']['y'])) {
            return null;
        }

        $asX = str_pad($asDetails['ec']['x'], 32, "\x00", STR_PAD_LEFT);
        $asY = str_pad($asDetails['ec']['y'], 32, "\x00", STR_PAD_LEFT);
        $asPublic = "\x04".$asX.$asY;

        $uaSpkiDer = hex2bin(self::P256_SPKI_PREFIX_HEX).$uaPublic;
        $uaPem = "-----BEGIN PUBLIC KEY-----\n"
            .chunk_split(base64_encode($uaSpkiDer), 64, "\n")
            ."-----END PUBLIC KEY-----\n";

        $uaPubKey = @openssl_pkey_get_public($uaPem);
        if (! $uaPubKey) {
            return null;
        }

        $sharedSecret = @openssl_pkey_derive($uaPubKey, $asPrivKey, 32);
        if ($sharedSecret === false || strlen($sharedSecret) === 0) {
            return null;
        }
        $sharedSecret = str_pad($sharedSecret, 32, "\x00", STR_PAD_LEFT);

        // RFC 8291 Section 3.3: Combine ECDH secret & client auth secret
        $keyInfo = "WebPush: info\x00".$uaPublic.$asPublic;
        $ikm = hash_hkdf('sha256', $sharedSecret, 32, $keyInfo, $authSecret);

        // RFC 8188 Section 2.2 & 2.3: Derive CEK (16 bytes) and Nonce (12 bytes)
        $salt = random_bytes(16);
        $cek = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\x00", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\x00", $salt);

        // RFC 8188 Section 2: Final record delimiter 0x02
        $paddedPlaintext = $plaintext."\x02";
        $tag = '';
        $ciphertext = @openssl_encrypt(
            $paddedPlaintext,
            'aes-128-gcm',
            $cek,
            OPENSSL_RAW_DATA,
            $nonce,
            $tag,
            '',
            16
        );

        if ($ciphertext === false || strlen($tag) !== 16) {
            return null;
        }

        // 86-byte aes128gcm header: salt (16) || rs (4, uint32BE=4096) || idlen (1, 65) || keyid (65, asPublic)
        $header = $salt.pack('N', 4096).chr(65).$asPublic;

        return $header.$ciphertext.$tag;
    }

    /**
     * Drain queued live notifications for the authenticated user's open-app heartbeat poll.
     */
    public static function pullQueuedNotifications(int $userId): array
    {
        $cacheKey = "live_notifs:user:{$userId}";
        $items = Cache::pull($cacheKey, []);

        return is_array($items) ? array_values($items) : [];
    }

    /**
     * Peek at the most recent push notification (used by Service Worker if a 0-byte push arrives).
     */
    public static function peekLatestNotification(int $userId): ?array
    {
        $latest = Cache::get("latest_push:user:{$userId}");

        return is_array($latest) ? $latest : null;
    }

    private static function sendCurlPush(string $endpoint, array $headers, string $body): array
    {
        if (! function_exists('curl_init')) {
            return [0, ''];
        }

        $attempt = function (bool $verifyTls) use ($endpoint, $headers, $body): array {
            $ch = curl_init($endpoint);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_TIMEOUT, 5);
            curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 3);

            // Negotiate HTTP/2 over TLS (required by Apple APNs web.push.apple.com)
            if (defined('CURL_HTTP_VERSION_2TLS')) {
                @curl_setopt($ch, CURLOPT_HTTP_VERSION, CURL_HTTP_VERSION_2TLS);
            }

            if ($verifyTls) {
                if (defined('CURLSSLOPT_NATIVE_CA')) {
                    @curl_setopt($ch, CURLOPT_SSL_OPTIONS, CURLSSLOPT_NATIVE_CA);
                }
            } else {
                curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, 0);
            }

            $resp = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            $errno = curl_errno($ch);
            curl_close($ch);

            return [$status, $errno, is_string($resp) ? $resp : ''];
        };

        [$status, $errno, $resp] = $attempt(true);

        // Local Windows dev fallback when a corporate/antivirus root CA triggers CURLE_SSL_CACERT (60)
        if ($status === 0 && $errno === 60 && app()->environment(['local', 'development'])) {
            [$status, , $resp] = $attempt(false);
        }

        return [$status, $resp];
    }

    private static function generateVapidKeys(): array
    {
        $config = [
            'curve_name' => 'prime256v1',
            'private_key_type' => OPENSSL_KEYTYPE_EC,
        ];

        $opensslCnf = self::detectWindowsOpensslCnf();
        if ($opensslCnf) {
            $config['config'] = $opensslCnf;
        }

        $res = @openssl_pkey_new($config);
        if (! $res) {
            return ['publicKey' => '', 'privateKey' => '', 'privatePem' => ''];
        }

        $pem = '';
        @openssl_pkey_export($res, $pem, null, $opensslCnf ? ['config' => $opensslCnf] : []);
        $details = @openssl_pkey_get_details($res);

        $x = str_pad($details['ec']['x'] ?? '', 32, "\0", STR_PAD_LEFT);
        $y = str_pad($details['ec']['y'] ?? '', 32, "\0", STR_PAD_LEFT);
        $d = str_pad($details['ec']['d'] ?? '', 32, "\0", STR_PAD_LEFT);

        $uncompressedPublic = "\x04".$x.$y;

        return [
            'publicKey' => self::base64UrlEncode($uncompressedPublic),
            'privateKey' => self::base64UrlEncode($d),
            'privatePem' => $pem,
        ];
    }

    private static function createVapidJwt(string $audience, string $privatePem): ?string
    {
        $rawSubject = trim((string) env('VAPID_SUBJECT', 'mailto:support@mwezi.org'));
        if (
            $rawSubject === '' ||
            str_contains($rawSubject, 'localhost') ||
            str_contains($rawSubject, '.local') ||
            (! str_starts_with($rawSubject, 'mailto:') && ! str_starts_with($rawSubject, 'https://'))
        ) {
            $rawSubject = 'mailto:support@mwezi.org';
        }

        $header = self::base64UrlEncode(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $claims = self::base64UrlEncode(json_encode([
            'aud' => $audience,
            'exp' => time() + 36000, // 10h (< 24h APNs strict limit)
            'sub' => $rawSubject,
        ]));

        $signingInput = $header.'.'.$claims;
        $derSignature = '';
        $ok = @openssl_sign($signingInput, $derSignature, $privatePem, OPENSSL_ALGO_SHA256);
        if (! $ok || ! $derSignature) {
            return null;
        }

        $rawSignature = self::derToRawEcdsa($derSignature);
        if (! $rawSignature) {
            return null;
        }

        return $signingInput.'.'.self::base64UrlEncode($rawSignature);
    }

    private static function derToRawEcdsa(string $der): ?string
    {
        if (strlen($der) < 8 || ord($der[0]) !== 0x30) {
            return null;
        }
        $offset = 2;
        if (ord($der[1]) > 0x80) {
            $offset += (ord($der[1]) - 0x80);
        }
        if (ord($der[$offset]) !== 0x02) {
            return null;
        }
        $rLen = ord($der[$offset + 1]);
        $r = substr($der, $offset + 2, $rLen);
        $offset += 2 + $rLen;

        if (! isset($der[$offset]) || ord($der[$offset]) !== 0x02) {
            return null;
        }
        $sLen = ord($der[$offset + 1]);
        $s = substr($der, $offset + 2, $sLen);

        $r = ltrim($r, "\x00");
        $s = ltrim($s, "\x00");

        return str_pad($r, 32, "\x00", STR_PAD_LEFT).str_pad($s, 32, "\x00", STR_PAD_LEFT);
    }

    private static function detectWindowsOpensslCnf(): ?string
    {
        if (PHP_OS_FAMILY !== 'Windows') {
            return null;
        }
        $envConf = getenv('OPENSSL_CONF');
        if ($envConf && is_file($envConf)) {
            return $envConf;
        }
        $phpDir = dirname(PHP_BINARY);
        $candidates = [
            $phpDir.DIRECTORY_SEPARATOR.'extras'.DIRECTORY_SEPARATOR.'ssl'.DIRECTORY_SEPARATOR.'openssl.cnf',
            'C:\\php-8.4.25\\extras\\ssl\\openssl.cnf',
        ];
        foreach ($candidates as $path) {
            if (is_file($path)) {
                return $path;
            }
        }

        return null;
    }

    public static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public static function base64UrlDecode(string $data): string
    {
        $remainder = strlen($data) % 4;
        if ($remainder) {
            $data .= str_repeat('=', 4 - $remainder);
        }
        $decoded = base64_decode(strtr($data, '-_', '+/'), true);

        return $decoded === false ? '' : $decoded;
    }
}
