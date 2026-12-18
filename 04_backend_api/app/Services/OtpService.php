<?php

namespace App\Services;

use App\Models\OtpVerification;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class OtpService
{
    public function requestOtp(string $phone, string $roleHint = 'customer'): array
    {
        $normalizedPhone = $this->normalizePhone($phone);
        $otpCode = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        $driver = (string) config('services.sms_otp.driver', 'log');

        $record = OtpVerification::create([
            'phone' => $normalizedPhone,
            'role_hint' => $roleHint,
            'otp_hash' => Hash::make($otpCode),
            'channel' => $driver === 'log' ? 'dev_log' : 'sms',
            'attempts' => 0,
            'expires_at' => now()->addMinutes(10),
        ]);

        $this->dispatchViaProvider($normalizedPhone, $otpCode, $driver);

        $response = [
            'verification_id' => $record->id,
            'phone' => $normalizedPhone,
            'expires_in_seconds' => 600,
            'channel' => $record->channel,
        ];

        // Expose OTP only in explicit local/testing environments when driver=log
        if ($driver === 'log' && app()->environment(['local', 'testing'])) {
            $response['dev_otp_preview'] = $otpCode;
        }

        return $response;
    }

    public function verifyOtp(string $phone, string $otp): OtpVerification
    {
        $normalizedPhone = $this->normalizePhone($phone);

        $record = OtpVerification::where('phone', $normalizedPhone)
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->latest('id')
            ->first();

        if (! $record) {
            throw new RuntimeException('OTP expired or not requested.');
        }

        if ($record->attempts >= 5) {
            throw new RuntimeException('Maximum OTP verification attempts exceeded.');
        }

        $record->increment('attempts');

        if (! Hash::check($otp, $record->otp_hash)) {
            throw new RuntimeException('Invalid OTP code.');
        }

        $record->update(['verified_at' => now()]);

        return $record;
    }

    public function normalizePhone(string $phone): string
    {
        $digits = preg_replace('/[^0-9+]/', '', trim($phone)) ?? '';
        if (str_starts_with($digits, '+')) {
            return $digits;
        }
        if (strlen($digits) === 10) {
            return '+91' . $digits;
        }

        return '+' . ltrim($digits, '0');
    }

    protected function dispatchViaProvider(string $phone, string $otpCode, string $driver): void
    {
        if ($driver === 'log') {
            Log::info('FR8Pulse SMS OTP generated', ['phone' => $phone, 'otp' => $otpCode]);

            return;
        }

        $apiKey = (string) config('services.sms_otp.api_key');
        if ($apiKey === '') {
            Log::warning('SMS OTP provider selected without API key; falling back to log', ['phone' => $phone]);

            return;
        }

        Http::timeout(8)->withHeaders([
            'authkey' => $apiKey,
            'Content-Type' => 'application/json',
        ])->post('https://control.msg91.com/api/v5/otp', [
            'template_id' => config('services.sms_otp.template_id'),
            'mobile' => ltrim($phone, '+'),
            'otp' => $otpCode,
        ]);
    }
}
