<?php

namespace App\Services;

use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

class WebPushService
{
    private const VAPID_STORAGE_PATH = 'vapid_keys.json';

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
            if (is_array($decoded) && !empty($decoded['publicKey'])) {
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
     * Queue a live discreet notification for both the Service Worker heartbeat bridge and Web Push endpoints.
     */
    public static function notifyUser(
        User $recipient,
        string $title,
        string $body,
        string $url = '/family-connect',
        string $tag = 'mwezi-connect'
    ): void {
        $discreet = (bool) ($recipient->privacySettings?->receive_discreet_notifications ?? true);

        $safeTitle = $discreet ? 'Mwezi' : $title;
        $safeBody = $discreet
            ? (str_contains($url, 'family-connect')
                ? 'New family message or update — tap to open.'
                : 'You have a new update waiting in Mwezi.')
            : $body;

        $payload = [
            'id' => uniqid('notif_', true),
            'title' => $safeTitle,
            'body' => $safeBody,
            'url' => $url,
            'tag' => $tag,
            'created_at' => now()->timestamp,
        ];

        // 1. Store in fast Cache queue for the Service Worker / App Heartbeat Bridge (works offline/LAN/localhost)
        $cacheKey = "live_notifs:user:{$recipient->id}";
        $queue = Cache::get($cacheKey, []);
        if (!is_array($queue)) {
            $queue = [];
        }
        $queue[] = $payload;
        if (count($queue) > 15) {
            $queue = array_slice($queue, -15);
        }
        Cache::put($cacheKey, $queue, now()->addMinutes(30));

        // 2. Dispatch non-blocking VAPID Web Push ping to registered PushManager endpoints (when in non-testing runtime)
        if (app()->runningUnitTests()) {
            return;
        }

        $subscriptions = PushSubscription::where('user_id', $recipient->id)->get();
        if ($subscriptions->isEmpty()) {
            return;
        }

        $keys = self::getVapidKeys();
        if (empty($keys['privatePem']) || empty($keys['publicKey'])) {
            return;
        }

        foreach ($subscriptions as $sub) {
            try {
                $parsed = parse_url($sub->endpoint);
                if (empty($parsed['scheme']) || empty($parsed['host'])) {
                    continue;
                }
                $audience = $parsed['scheme'] . '://' . $parsed['host'] . (!empty($parsed['port']) ? ':' . $parsed['port'] : '');
                $jwt = self::createVapidJwt($audience, $keys['privatePem']);
                if (!$jwt) {
                    continue;
                }

                // Send lightweight tickle push (no body encryption overhead required; SW fetches/displays discreet notification)
                $response = Http::timeout(2)
                    ->withHeaders([
                        'TTL' => '2419200',
                        'Urgency' => 'high',
                        'Authorization' => 'vapid t=' . $jwt . ', k=' . $keys['publicKey'],
                    ])
                    ->withBody('', 'application/octet-stream')
                    ->post($sub->endpoint);

                if (in_array($response->status(), [404, 410], true)) {
                    $sub->delete();
                } else {
                    $sub->update(['last_notified_at' => now()]);
                }
            } catch (\Throwable $e) {
                // Gracefully ignore outbound network/SSL blocks on local offline machines
            }
        }
    }

    /**
     * Drain queued live notifications for the authenticated user's heartbeat poll.
     */
    public static function pullQueuedNotifications(int $userId): array
    {
        $cacheKey = "live_notifs:user:{$userId}";
        $items = Cache::pull($cacheKey, []);
        return is_array($items) ? array_values($items) : [];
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
        if (!$res) {
            return ['publicKey' => '', 'privateKey' => '', 'privatePem' => ''];
        }

        $pem = '';
        @openssl_pkey_export($res, $pem, null, $opensslCnf ? ['config' => $opensslCnf] : []);
        $details = @openssl_pkey_get_details($res);

        $x = str_pad($details['ec']['x'] ?? '', 32, "\0", STR_PAD_LEFT);
        $y = str_pad($details['ec']['y'] ?? '', 32, "\0", STR_PAD_LEFT);
        $d = str_pad($details['ec']['d'] ?? '', 32, "\0", STR_PAD_LEFT);

        $uncompressedPublic = "\x04" . $x . $y;

        return [
            'publicKey' => self::base64UrlEncode($uncompressedPublic),
            'privateKey' => self::base64UrlEncode($d),
            'privatePem' => $pem,
        ];
    }

    private static function createVapidJwt(string $audience, string $privatePem): ?string
    {
        $header = self::base64UrlEncode(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $claims = self::base64UrlEncode(json_encode([
            'aud' => $audience,
            'exp' => time() + 43200,
            'sub' => env('VAPID_SUBJECT', 'mailto:support@mwezi.org'),
        ]));

        $signingInput = $header . '.' . $claims;
        $derSignature = '';
        $ok = @openssl_sign($signingInput, $derSignature, $privatePem, OPENSSL_ALGO_SHA256);
        if (!$ok || !$derSignature) {
            return null;
        }

        $rawSignature = self::derToRawEcdsa($derSignature);
        if (!$rawSignature) {
            return null;
        }

        return $signingInput . '.' . self::base64UrlEncode($rawSignature);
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

        if (!isset($der[$offset]) || ord($der[$offset]) !== 0x02) {
            return null;
        }
        $sLen = ord($der[$offset + 1]);
        $s = substr($der, $offset + 2, $sLen);

        $r = ltrim($r, "\x00");
        $s = ltrim($s, "\x00");

        return str_pad($r, 32, "\x00", STR_PAD_LEFT) . str_pad($s, 32, "\x00", STR_PAD_LEFT);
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
            $phpDir . DIRECTORY_SEPARATOR . 'extras' . DIRECTORY_SEPARATOR . 'ssl' . DIRECTORY_SEPARATOR . 'openssl.cnf',
            'C:\\php-8.4.25\\extras\\ssl\\openssl.cnf',
        ];
        foreach ($candidates as $path) {
            if (is_file($path)) {
                return $path;
            }
        }
        return null;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
