<?php

namespace Tests\Feature;

use App\Models\PhonePasswordResetOtp;
use App\Models\SmsAlertLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PhonePasswordResetOtpTest extends TestCase
{
    use RefreshDatabase;

    public function test_phone_user_can_request_textbee_otp_and_reset_password(): void
    {
        config([
            'services.sms.driver' => 'textbee',
            'services.sms.textbee_base_url' => 'https://api.textbee.dev/api/v1',
            'services.sms.textbee_api_key' => 'tb_test_key_123',
            'services.sms.textbee_device_id' => 'dev_zambia_01',
        ]);

        $capturedOtp = null;

        Http::fake([
            'https://api.textbee.dev/api/v1/gateway/devices/dev_zambia_01/send-sms' => function ($request) use (&$capturedOtp) {
                $this->assertSame('tb_test_key_123', $request->header('x-api-key')[0] ?? null);
                $this->assertSame(['+260977123456'], $request['recipients']);
                if (preg_match('/\b(\d{6})\b/', (string) $request['message'], $m)) {
                    $capturedOtp = $m[1];
                }

                return Http::response([
                    'data' => ['smsBatchId' => 'TB-BATCH-999'],
                ], 201);
            },
        ]);

        $user = User::factory()->create([
            'phone' => '+260977123456',
            'email' => null,
            'password' => Hash::make('OldPassword123!'),
        ]);

        // Request OTP using local Zambian format (0977...)
        $this->post(route('password.phone.send'), [
            'phone' => '0977123456',
        ])->assertRedirect()->assertSessionHas('phone_otp_sent', true);

        $this->assertNotNull($capturedOtp);
        $this->assertDatabaseHas('sms_alert_logs', [
            'user_id' => $user->id,
            'recipient_phone' => '+260977123456',
            'alert_type' => 'password_reset_otp',
            'provider' => 'textbee',
            'status' => 'sent',
            'provider_reference' => 'TB-BATCH-999',
        ]);

        // Wrong OTP fails and increments attempts
        $this->post(route('password.phone.reset'), [
            'phone' => '0977123456',
            'otp' => $capturedOtp === '000000' ? '111111' : '000000',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertSessionHasErrors('otp');

        $otpRecord = PhonePasswordResetOtp::where('user_id', $user->id)->latest()->firstOrFail();
        $this->assertSame(1, $otpRecord->attempts);

        // Correct OTP resets password and redirects to login
        $this->post(route('password.phone.reset'), [
            'phone' => '+260977123456',
            'otp' => $capturedOtp,
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertRedirect(route('login'));

        $user->refresh();
        $this->assertTrue(Hash::check('NewPassword123!', $user->password));

        // Reusing the same OTP fails
        $this->post(route('password.phone.reset'), [
            'phone' => '+260977123456',
            'otp' => $capturedOtp,
            'password' => 'AnotherPass123!',
            'password_confirmation' => 'AnotherPass123!',
        ])->assertSessionHasErrors('otp');
    }

    public function test_expired_otp_cannot_reset_password(): void
    {
        $user = User::factory()->create([
            'phone' => '+260966555444',
            'email' => null,
        ]);

        PhonePasswordResetOtp::create([
            'user_id' => $user->id,
            'phone' => '+260966555444',
            'otp_hash' => Hash::make('654321'),
            'attempts' => 0,
            'expires_at' => now()->subMinute(),
        ]);

        $this->post(route('password.phone.reset'), [
            'phone' => '0966555444',
            'otp' => '654321',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])->assertSessionHasErrors('otp');
    }
}
