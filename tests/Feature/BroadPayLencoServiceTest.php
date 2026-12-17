<?php

namespace Tests\Feature;

use App\Models\Donation;
use App\Services\BroadPayLencoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BroadPayLencoServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_mobile_money_falls_back_to_checkout_popup_when_server_ip_is_not_whitelisted(): void
    {
        config([
            'services.lenco.secret_key' => 'test-secret',
            'services.lenco.public_key' => 'pub-test-key',
        ]);

        Http::fake([
            '*/collections/mobile-money' => Http::response([
                'status' => false,
                'message' => 'No IP Address has been whitelisted',
            ], 401),
        ]);

        $donation = $this->createMobileMoneyDonation();

        $result = app(BroadPayLencoService::class)->initiatePayment($donation);

        $this->assertSame('widget_ready', $result['status']);
        $this->assertSame('pub-test-key', $result['public_key']);
        $this->assertSame($donation->payment_reference, $result['reference']);
        $this->assertContains('mobile-money', $result['channels']);
        $this->assertSame('pending', $donation->fresh()->payment_status);
    }

    public function test_mobile_money_reports_failure_when_direct_api_rejects_and_no_public_key_is_configured(): void
    {
        config([
            'services.lenco.secret_key' => 'test-secret',
            'services.lenco.public_key' => null,
        ]);

        Http::fake([
            '*/collections/mobile-money' => Http::response([
                'status' => false,
                'message' => 'No IP Address has been whitelisted',
            ], 401),
        ]);

        $result = app(BroadPayLencoService::class)->initiatePayment($this->createMobileMoneyDonation());

        $this->assertSame('failed', $result['status']);
        $this->assertStringContainsString('No IP Address has been whitelisted', $result['instruction']);
    }

    private function createMobileMoneyDonation(): Donation
    {
        return Donation::create([
            'donor_name' => 'Test Donor',
            'donor_email' => 'donor@example.com',
            'donor_phone' => '0772640546',
            'donation_type' => 'general',
            'resource_category' => 'money',
            'amount_zmw' => 150,
            'girls_supported_count' => 1,
            'payment_reference' => 'ZMW-SPON-TESTREF1',
            'payment_method' => 'broadpay_momo',
            'payment_status' => 'pending',
            'allocated_count' => 0,
        ]);
    }
}
