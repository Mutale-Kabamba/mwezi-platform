<?php

namespace App\Services;

use App\Models\CommunityServiceHub;
use App\Models\Donation;
use App\Models\SponsorshipCampaign;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class BroadPayLencoService
{
    protected string $baseUrl;

    protected ?string $secretKey;

    protected ?string $publicKey;

    protected ?string $apiName;

    protected string $currency;

    public function __construct()
    {
        $this->baseUrl = rtrim(config('services.lenco.base_url', 'https://api.lenco.co/access/v2'), '/');
        $this->secretKey = config('services.lenco.secret_key') ?: config('services.broadpay.api_key');
        $this->publicKey = config('services.lenco.public_key');
        $this->apiName = config('services.lenco.api_name', 'MUX');
        $this->currency = config('services.lenco.currency', 'ZMW');
    }

    /**
     * Start a Lenco payment for a donation.
     *
     * Mobile Money: the server asks Lenco to send a PIN prompt straight to the donor's phone and the
     * Mwezi UI waits for confirmation. Card: Lenco's secure card popup is opened in the browser.
     * A donation is only ever marked completed once Lenco confirms it.
     *
     * @return array<string, mixed>
     */
    public function initiatePayment(Donation $donation): array
    {
        $formattedPhone = $this->formatZambianPhone($donation->donor_phone);
        $operator = $this->detectZambianOperator($formattedPhone);

        if ($donation->payment_method === 'broadpay_momo') {
            return $this->requestMobileMoneyPrompt($donation, $formattedPhone, $operator);
        }

        if (! $this->publicKey) {
            return $this->failedResult($donation, 'Card payments are not available right now. Please use Mobile Money.');
        }

        return $this->buildCardCheckout($donation, $formattedPhone);
    }

    /**
     * Ask Lenco to push a Mobile Money PIN prompt to the donor's phone.
     *
     * @return array<string, mixed>
     */
    protected function requestMobileMoneyPrompt(Donation $donation, string $formattedPhone, string $operator): array
    {
        if (! $this->secretKey) {
            return $this->failedResult($donation, 'Mobile Money payments are not available right now. Please try again later.');
        }

        try {
            $response = $this->lencoRequest(30)->post("{$this->baseUrl}/collections/mobile-money", [
                'amount' => (float) $donation->amount_zmw,
                'reference' => $donation->payment_reference,
                'phone' => $formattedPhone,
                'operator' => $operator,
            ]);
        } catch (\Exception $e) {
            Log::error('Lenco mobile money request failed: '.$e->getMessage());

            return $this->failedResult($donation, 'We could not reach the payment service. Please try again in a moment.');
        }

        $resData = $response->json() ?? [];

        if (! $response->successful() || empty($resData['status'])) {
            Log::warning('Lenco collection returned error', ['http_status' => $response->status(), 'body' => $resData]);

            // Only validation errors (e.g. a bad number) are the donor's to fix; anything else is our setup.
            if (in_array($response->status(), [400, 422], true) && ! empty($resData['message'])) {
                return $this->failedResult($donation, "{$resData['message']} Please check your number and try again.");
            }

            return $this->failedResult($donation, 'We could not send the Mobile Money prompt right now. Please try again in a few minutes.');
        }

        $data = $resData['data'] ?? [];
        $lencoRef = $data['lencoReference'] ?? $data['id'] ?? null;
        $isPaid = strtolower($data['status'] ?? '') === 'successful';

        $donation->update(['gateway_transaction_id' => $lencoRef]);

        if ($isPaid) {
            $this->markCompleted($donation, $lencoRef);
        }

        return [
            'status' => $isPaid ? 'completed' : 'pending',
            'mode' => 'mobile_money',
            'gateway' => 'Lenco by BroadPay',
            'gateway_transaction_id' => $lencoRef,
            'reference' => $donation->payment_reference,
            'operator' => strtoupper($operator),
            'phone' => $formattedPhone,
            'amount' => (float) $donation->amount_zmw,
            'currency' => $this->currency,
            'instruction' => "A Mobile Money prompt has been sent to {$formattedPhone}. Enter your PIN on your phone to approve.",
        ];
    }

    /**
     * Build the payload for Lenco's browser card checkout popup (inline.js).
     *
     * @return array<string, mixed>
     */
    protected function buildCardCheckout(Donation $donation, string $formattedPhone): array
    {
        $nameParts = preg_split('/\s+/', trim((string) ($donation->donor_name ?: 'Kind Supporter')), 2);
        $isSandbox = str_contains(strtolower($this->baseUrl), 'sandbox');

        return [
            'status' => 'widget_ready',
            'mode' => 'widget',
            'gateway' => 'Lenco by BroadPay',
            'public_key' => $this->publicKey,
            'script_url' => $isSandbox
                ? 'https://pay.sandbox.lenco.co/js/v1/inline.js'
                : 'https://pay.lenco.co/js/v1/inline.js',
            'gateway_transaction_id' => null,
            'reference' => $donation->payment_reference,
            'phone' => $formattedPhone,
            'email' => $donation->donor_email ?: 'supporter@mwezi.org',
            'first_name' => $nameParts[0] ?: 'Kind',
            'last_name' => $nameParts[1] ?? 'Supporter',
            'amount' => (float) $donation->amount_zmw,
            'currency' => $this->currency,
            'channels' => ['card'],
            'label' => 'Mwezi — Sponsor a Girl',
            'girls_supported' => $donation->girls_supported_count,
            'instruction' => 'Enter your card details in the secure Lenco checkout.',
        ];
    }

    /**
     * Check a donation's payment status with Lenco. Only Lenco's answer can mark it completed.
     *
     * @return array<string, mixed>
     */
    public function verifyPaymentStatus(string $reference): array
    {
        $donation = Donation::where('payment_reference', $reference)->first();

        if (! $donation) {
            return [
                'status' => 'not_found',
                'message' => 'Donation reference not found.',
            ];
        }

        if (in_array($donation->payment_status, ['completed', 'failed'], true)) {
            return $this->statusResult($donation);
        }

        if (! $this->secretKey) {
            return $this->statusResult($donation, 'Waiting for payment confirmation.');
        }

        try {
            $response = $this->lencoRequest(15)->get("{$this->baseUrl}/collections/status/{$reference}");
            $resData = $response->json() ?? [];
        } catch (\Exception $e) {
            Log::error('Lenco status verify error: '.$e->getMessage());

            return $this->statusResult($donation, 'Waiting for payment confirmation.');
        }

        if (! $response->successful() || empty($resData['status']) || empty($resData['data'])) {
            Log::warning('Lenco status check returned error', ['http_status' => $response->status(), 'body' => $resData]);

            return $this->statusResult($donation, 'Waiting for payment confirmation.');
        }

        $data = $resData['data'];
        $lencoStatus = strtolower($data['status'] ?? '');
        $lencoRef = $data['lencoReference'] ?? $data['id'] ?? $donation->gateway_transaction_id;

        if (in_array($lencoStatus, ['successful', 'completed', 'paid'], true)) {
            $this->markCompleted($donation, $lencoRef);

            return $this->statusResult($donation->fresh(), 'Payment approved. Thank you!');
        }

        if (in_array($lencoStatus, ['failed', 'declined', 'cancelled'], true)) {
            $donation->update(['payment_status' => 'failed']);

            return $this->statusResult($donation, $data['reasonForFailure'] ?? 'The payment was declined or cancelled.');
        }

        return $this->statusResult($donation, 'Waiting for you to approve the payment...');
    }

    /**
     * Mark a donation as paid and apply its impact exactly once.
     */
    protected function markCompleted(Donation $donation, ?string $lencoRef): void
    {
        if ($donation->payment_status === 'completed') {
            return;
        }

        $donation->update([
            'payment_status' => 'completed',
            'gateway_transaction_id' => $lencoRef ?: $donation->gateway_transaction_id,
        ]);

        $this->fulfillDonation($donation);
    }

    /**
     * @return array<string, mixed>
     */
    protected function statusResult(Donation $donation, ?string $message = null): array
    {
        return [
            'status' => $donation->payment_status,
            'gateway' => 'Lenco by BroadPay',
            'gateway_transaction_id' => $donation->gateway_transaction_id,
            'reference' => $donation->payment_reference,
            'amount' => (float) $donation->amount_zmw,
            'girls_supported' => $donation->girls_supported_count,
            'message' => $message ?? match ($donation->payment_status) {
                'completed' => 'Payment approved. Thank you!',
                'failed' => 'The payment was not completed.',
                default => 'Waiting for payment confirmation.',
            },
        ];
    }

    /**
     * Mark the donation failed and return a result the Mwezi payment modal can display.
     *
     * @return array<string, mixed>
     */
    protected function failedResult(Donation $donation, string $message): array
    {
        $donation->update(['payment_status' => 'failed']);

        return [
            'status' => 'failed',
            'gateway' => 'Lenco by BroadPay',
            'gateway_transaction_id' => null,
            'reference' => $donation->payment_reference,
            'amount' => (float) $donation->amount_zmw,
            'instruction' => $message,
        ];
    }

    protected function lencoRequest(int $timeoutSeconds): PendingRequest
    {
        return Http::withToken((string) $this->secretKey)
            ->acceptJson()
            ->withUserAgent('MweziPlatform/2.0 (Zambia)')
            ->timeout($timeoutSeconds)
            ->withOptions(['force_ip_resolve' => 'v4']);
    }

    /**
     * Process asynchronous webhook callback from BroadPay / Lenco
     */
    public function handleWebhook(array $payload, ?string $signature = null): array
    {
        $secret = config('services.lenco.webhook_secret') ?: config('services.broadpay.webhook_secret');
        if ($secret && $signature) {
            $expectedSignature = hash_hmac('sha256', json_encode($payload), $secret);
            if (! hash_equals($expectedSignature, (string) $signature)) {
                Log::warning('Lenco webhook signature mismatch', ['expected' => $expectedSignature, 'received' => $signature]);

                return ['success' => false, 'message' => 'Invalid webhook signature'];
            }
        }

        $reference = $payload['reference'] ?? $payload['data']['reference'] ?? null;
        $status = strtolower($payload['status'] ?? $payload['data']['status'] ?? '');
        $txnId = $payload['lencoReference'] ?? $payload['data']['lencoReference'] ?? $payload['data']['id'] ?? null;

        if (! $reference) {
            return ['success' => false, 'message' => 'Missing reference in payload'];
        }

        $donation = Donation::where('payment_reference', $reference)->first();
        if (! $donation) {
            return ['success' => false, 'message' => 'Donation reference not found'];
        }

        if (in_array($status, ['successful', 'success', 'completed', 'paid'])) {
            if ($donation->payment_status !== 'completed') {
                $donation->update([
                    'payment_status' => 'completed',
                    'gateway_transaction_id' => $txnId ?: $donation->gateway_transaction_id,
                ]);

                $this->fulfillDonation($donation);
            }

            return ['success' => true, 'message' => 'Donation marked as completed'];
        } elseif (in_array($status, ['failed', 'cancelled', 'declined'])) {
            $donation->update(['payment_status' => 'failed']);

            return ['success' => true, 'message' => 'Donation marked as failed'];
        }

        return ['success' => true, 'message' => 'Status acknowledged: '.$status];
    }

    /**
     * Fulfill campaign total and increment community hub kits
     */
    public function fulfillDonation(Donation $donation): void
    {
        if ($donation->campaign_id) {
            $campaign = SponsorshipCampaign::find($donation->campaign_id);
            if ($campaign) {
                $campaign->increment('raised_amount_zmw', $donation->amount_zmw);
            }
        }

        // If target hub is assigned, credit hub's emergency inventory and recalculate stock levels
        if ($donation->target_hub_id) {
            $hub = CommunityServiceHub::find($donation->target_hub_id);
            if ($hub) {
                if ($donation->donation_type === 'emergency_kit_bundle') {
                    $unitsAdded = max(1, (int) floor($donation->amount_zmw / 50));
                    $hub->increment('emergency_kits_qty', $unitsAdded);
                } else {
                    $unitsAdded = max(1, (int) floor($donation->amount_zmw / 50));
                    $hub->increment('current_reusable_pads_stock', $unitsAdded);
                }

                $hub->recalculateStockLevels();
                $hub->save();

                $donation->update(['allocated_count' => $unitsAdded]);
            }
        }
    }

    /**
     * Detect Zambian Operator (airtel, mtn, zamtel)
     */
    public function detectZambianOperator(?string $phone): string
    {
        $cleaned = $this->formatZambianPhone($phone);

        // Airtel: 097, 077
        if (str_starts_with($cleaned, '097') || str_starts_with($cleaned, '077')) {
            return 'airtel';
        }

        // MTN: 096, 076
        if (str_starts_with($cleaned, '096') || str_starts_with($cleaned, '076')) {
            return 'mtn';
        }

        // Zamtel: 095, 075
        if (str_starts_with($cleaned, '095') || str_starts_with($cleaned, '075')) {
            return 'zamtel';
        }

        return 'airtel';
    }

    /**
     * Format phone to standard 10-digit Zambian format: 09XXXXXXXX or 07XXXXXXXX
     */
    public function formatZambianPhone(?string $phone): string
    {
        if (! $phone) {
            return '0970000000';
        }

        $cleaned = preg_replace('/[^0-9]/', '', $phone);

        // If begins with 260, replace with 0
        if (str_starts_with($cleaned, '260') && strlen($cleaned) >= 12) {
            $cleaned = '0'.substr($cleaned, 3);
        }

        // If begins with 9 or 7 (9 digits), prepend 0
        if (strlen($cleaned) === 9 && (str_starts_with($cleaned, '9') || str_starts_with($cleaned, '7'))) {
            $cleaned = '0'.$cleaned;
        }

        return $cleaned;
    }
}
