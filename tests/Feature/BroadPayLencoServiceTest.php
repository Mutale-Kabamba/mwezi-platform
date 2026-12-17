<?php

namespace Tests\Feature;

use App\Models\Donation;
use App\Models\SponsorshipCampaign;
use App\Services\BroadPayLencoService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BroadPayLencoServiceTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.lenco.base_url' => 'https://api.lenco.co/access/v2',
            'services.lenco.secret_key' => 'test-secret',
            'services.lenco.public_key' => 'pub-test-key',
        ]);
    }

    public function test_mobile_money_sends_phone_prompt_and_waits_in_mwezi_ui(): void
    {
        Http::fake([
            '*/collections/mobile-money' => Http::response([
                'status' => true,
                'data' => ['lencoReference' => 'LENCO-123', 'status' => 'pay-offline'],
            ]),
        ]);

        $donation = $this->createDonation('broadpay_momo');

        $result = app(BroadPayLencoService::class)->initiatePayment($donation);

        $this->assertSame('pending', $result['status']);
        $this->assertSame('mobile_money', $result['mode']);
        $this->assertSame('AIRTEL', $result['operator']);
        $this->assertSame('pending', $donation->fresh()->payment_status);
        $this->assertSame('LENCO-123', $donation->fresh()->gateway_transaction_id);

        Http::assertSent(fn ($request) => $request['phone'] === '0772640546'
            && $request['operator'] === 'airtel'
            && $request['reference'] === $donation->payment_reference);
    }

    public function test_mobile_money_rejection_fails_without_opening_lenco_popup(): void
    {
        Http::fake([
            '*/collections/mobile-money' => Http::response([
                'status' => false,
                'message' => 'No IP Address has been whitelisted.',
            ], 401),
        ]);

        $donation = $this->createDonation('broadpay_momo');

        $result = app(BroadPayLencoService::class)->initiatePayment($donation);

        $this->assertSame('failed', $result['status']);
        $this->assertArrayNotHasKey('mode', $result);
        $this->assertStringNotContainsString('whitelisted', $result['instruction']);
        $this->assertSame('failed', $donation->fresh()->payment_status);
    }

    public function test_card_payment_opens_lenco_checkout_with_card_only(): void
    {
        Http::fake();

        $result = app(BroadPayLencoService::class)->initiatePayment($this->createDonation('broadpay_card'));

        $this->assertSame('widget_ready', $result['status']);
        $this->assertSame(['card'], $result['channels']);
        $this->assertSame('pub-test-key', $result['public_key']);
        Http::assertNothingSent();
    }

    public function test_status_check_completes_donation_only_when_lenco_confirms_payment(): void
    {
        $campaign = SponsorshipCampaign::create([
            'title' => 'Lusaka Girls Dignity Drive',
            'description' => 'Reusable pads.',
            'target_amount_zmw' => 50000,
            'raised_amount_zmw' => 0,
            'target_girls_count' => 300,
            'active' => true,
        ]);
        $donation = $this->createDonation('broadpay_momo', ['campaign_id' => $campaign->id]);

        Http::fakeSequence('*/collections/status/*')
            ->push(['status' => true, 'data' => ['status' => 'pay-offline']])
            ->push(['status' => true, 'data' => ['status' => 'successful', 'lencoReference' => 'LENCO-999']]);

        $this->getJson("/sponsor/verify/{$donation->payment_reference}?lenco_reference=FAKE")
            ->assertOk()
            ->assertJsonPath('status', 'pending');
        $this->assertSame('pending', $donation->fresh()->payment_status);

        $this->getJson("/sponsor/verify/{$donation->payment_reference}")
            ->assertOk()
            ->assertJsonPath('status', 'completed');
        $this->assertSame('LENCO-999', $donation->fresh()->gateway_transaction_id);
        $this->assertEquals(150, $campaign->fresh()->raised_amount_zmw);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createDonation(string $paymentMethod, array $overrides = []): Donation
    {
        return Donation::create(array_merge([
            'donor_name' => 'Test Donor',
            'donor_email' => 'donor@example.com',
            'donor_phone' => '0772640546',
            'donation_type' => 'reusable_pad_pack',
            'resource_category' => 'money',
            'amount_zmw' => 150,
            'girls_supported_count' => 1,
            'payment_reference' => 'ZMW-SPON-'.strtoupper(fake()->bothify('????####')),
            'payment_method' => $paymentMethod,
            'payment_status' => 'pending',
            'allocated_count' => 0,
        ], $overrides));
    }
}
