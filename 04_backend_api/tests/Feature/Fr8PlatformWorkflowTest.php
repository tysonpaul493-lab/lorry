<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Driver;
use App\Models\Vehicle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Fr8PlatformWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.razorpay.key_id' => 'rzp_test_sandbox_demo',
            'services.razorpay.key_secret' => 'test_secret_key_for_hmac_only',
            'services.razorpay.webhook_secret' => 'test_webhook_secret_only',
            'services.sms_otp.driver' => 'log',
        ]);
        $this->seed();
    }

    public function test_public_catalog_routes_and_freight_calculator(): void
    {
        $this->getJson('/api/v1/public/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok');

        $catalog = $this->getJson('/api/v1/public/catalog/vehicle-types')
            ->assertOk();
        $vtypeId = $catalog->json('data.0.id');

        $this->getJson('/api/v1/public/routes/popular')
            ->assertOk()
            ->assertJsonStructure(['data' => [['origin_city', 'destination_city', 'distance_km']]]);

        $this->postJson('/api/v1/public/freight-calculator', [
            'origin_city' => 'Bengaluru',
            'destination_city' => 'Chennai',
            'vehicle_type_id' => $vtypeId,
            'is_return_load' => true,
        ])
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'pricing' => ['median_freight', 'market_range_min', 'market_range_max', 'gst_amount', 'total_payable'],
                ],
            ]);
    }

    public function test_otp_login_and_strict_role_isolation(): void
    {
        $otpRes = $this->postJson('/api/v1/auth/otp/request', [
            'phone' => '9876543210',
            'role_hint' => 'customer',
        ])->assertOk();

        $otpCode = $otpRes->json('data.dev_otp_preview');
        $this->assertNotEmpty($otpCode);

        $verifyRes = $this->postJson('/api/v1/auth/otp/verify', [
            'phone' => '9876543210',
            'otp' => $otpCode,
            'role' => 'customer',
        ])->assertOk();

        $customerToken = $verifyRes->json('data.token');

        // Customer cannot access Transporter or Admin endpoints
        $this->withToken($customerToken)
            ->getJson('/api/v1/transporter/marketplace/loads')
            ->assertForbidden();

        $this->withToken($customerToken)
            ->getJson('/api/v1/admin/overview')
            ->assertForbidden();
    }

    public function test_end_to_end_bidding_booking_dispatch_gps_lr_pod_and_razorpay_verification(): void
    {
        // 1. Customer & Transporter & Driver OTP logins
        $custOtp = $this->postJson('/api/v1/auth/otp/request', ['phone' => '9876543210', 'role_hint' => 'customer'])->json('data.dev_otp_preview');
        $custToken = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $custOtp, 'role' => 'customer'])->json('data.token');

        $transOtp = $this->postJson('/api/v1/auth/otp/request', ['phone' => '9876500001', 'role_hint' => 'transporter'])->json('data.dev_otp_preview');
        $transToken = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876500001', 'otp' => $transOtp, 'role' => 'transporter'])->json('data.token');

        $drvOtp = $this->postJson('/api/v1/auth/otp/request', ['phone' => '9876511111', 'role_hint' => 'driver'])->json('data.dev_otp_preview');
        $drvToken = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876511111', 'otp' => $drvOtp, 'role' => 'driver'])->json('data.token');

        $adminToken = $this->postJson('/api/v1/auth/admin/login', [
            'email' => 'admin@fr8pulse.local',
            'password' => 'Admin@12345',
        ])->assertOk()->json('data.token');

        $vtypeId = $this->getJson('/api/v1/public/catalog/vehicle-types')->json('data.4.id');

        $asToken = function (string $token) {
            auth()->forgetGuards();

            return $this->withToken($token);
        };

        // 2. Customer posts competitive bidding load
        $loadRes = $asToken($custToken)->postJson('/api/v1/customer/loads', [
            'vehicle_type_id' => $vtypeId,
            'booking_mode' => 'bidding',
            'pickup_city' => 'Pune',
            'pickup_address' => 'Chakan MIDC Phase 2',
            'drop_city' => 'Bengaluru',
            'drop_address' => 'Bommasandra Industrial Area',
            'cargo_type' => 'Auto Components',
            'cargo_weight_tonnes' => 15.0,
            'pickup_scheduled_at' => now()->addDays(1)->toIso8601String(),
        ])->assertCreated();

        $loadId = $loadRes->json('data.load.id');
        $auctionId = $loadRes->json('data.auction.id');

        // 3. Transporter places & revises bid
        $vehicle = Vehicle::firstOrFail();
        $bidRes = $asToken($transToken)->postJson("/api/v1/transporter/auctions/{$auctionId}/bids", [
            'amount' => 45000,
            'vehicle_id' => $vehicle->id,
            'transit_hours_estimate' => 18,
        ])->assertCreated();
        $bidId = $bidRes->json('data.id');

        $asToken($transToken)->postJson("/api/v1/transporter/auctions/{$auctionId}/bids", [
            'amount' => 42500,
            'revision_reason' => 'Return corridor match',
        ])->assertCreated()->assertJsonPath('data.revision_count', 1);

        // 4. Customer compares & accepts winning bid
        $asToken($custToken)->getJson("/api/v1/customer/loads/{$loadId}/bids")
            ->assertOk()
            ->assertJsonPath('data.0.amount', 42500);

        $bookingRes = $asToken($custToken)->postJson("/api/v1/customer/bids/{$bidId}/accept")
            ->assertOk();
        $bookingId = $bookingRes->json('data.id');

        // 5. Razorpay advance order creation & strict HMAC verification
        $orderRes = $asToken($custToken)->postJson('/api/v1/customer/payments/razorpay/order', [
            'booking_id' => $bookingId,
            'stage' => 'advance',
        ])->assertCreated();

        $rpOrderId = $orderRes->json('data.razorpay_order_id');

        // Invalid signature MUST fail and never mark booking paid
        $asToken($custToken)->postJson('/api/v1/customer/payments/razorpay/verify', [
            'razorpay_order_id' => $rpOrderId,
            'razorpay_payment_id' => 'pay_fake123',
            'razorpay_signature' => 'invalid_signature',
        ])->assertStatus(422);

        $this->assertEquals('advance_pending', Booking::findOrFail($bookingId)->payment_status);

        // Valid HMAC signature succeeds
        $rpPayId = 'pay_valid998877';
        $validSig = hash_hmac('sha256', $rpOrderId . '|' . $rpPayId, 'test_secret_key_for_hmac_only');
        $asToken($custToken)->postJson('/api/v1/customer/payments/razorpay/verify', [
            'razorpay_order_id' => $rpOrderId,
            'razorpay_payment_id' => $rpPayId,
            'razorpay_signature' => $validSig,
        ])->assertOk()->assertJsonPath('data.signature_verified', true);

        $this->assertEquals('advance_paid', Booking::findOrFail($bookingId)->payment_status);

        // 6. Transporter assigns vehicle & driver
        $driver = Driver::firstOrFail();
        $assignRes = $asToken($transToken)->postJson("/api/v1/transporter/bookings/{$bookingId}/assign", [
            'vehicle_id' => $vehicle->id,
            'driver_id' => $driver->id,
        ])->assertCreated();
        $assignmentId = $assignRes->json('data.id');

        // 7. Driver accepts, confirms loading (auto-generates LR), streams GPS, submits POD
        $asToken($drvToken)->postJson("/api/v1/driver/assignments/{$assignmentId}/accept")->assertOk();

        $lrRes = $asToken($drvToken)->postJson("/api/v1/driver/assignments/{$assignmentId}/status", [
            'stage' => 'loading_confirmed',
            'lat' => 18.7606,
            'lng' => 73.8636,
        ])->assertOk();
        $this->assertNotEmpty($lrRes->json('data.lorry_receipt.lr_number'));

        $asToken($drvToken)->postJson("/api/v1/driver/assignments/{$assignmentId}/tracking/start", ['mode' => 'foreground'])->assertCreated();
        $asToken($drvToken)->postJson("/api/v1/driver/assignments/{$assignmentId}/gps", [
            'latitude' => 16.7050,
            'longitude' => 74.2433,
            'speed_kmh' => 62.5,
            'accuracy_meters' => 8.4,
        ])->assertCreated();

        $asToken($custToken)->getJson("/api/v1/customer/bookings/{$bookingId}/tracking")
            ->assertOk()
            ->assertJsonPath('data.latest_location.latitude', 16.705);

        $podRes = $asToken($drvToken)->postJson("/api/v1/driver/assignments/{$assignmentId}/pod", [
            'receiver_name' => 'Suresh Menon',
            'receiver_phone' => '+919900112233',
            'delivered_lat' => 12.8167,
            'delivered_lng' => 77.6975,
            'signature_base64' => base64_encode('SIG_PNG_BYTES'),
        ])->assertCreated();
        $podId = $podRes->json('data.id');

        // 8. Admin verifies POD -> Settlement becomes eligible -> Disburse payout
        $asToken($adminToken)->postJson('/api/v1/admin/verifications/decide', [
            'entity_type' => 'pod',
            'entity_id' => $podId,
            'decision' => 'verified',
        ])->assertOk();

        $settlementId = $asToken($adminToken)->getJson('/api/v1/admin/settlements')
            ->assertOk()
            ->json('data.0.id');

        $asToken($adminToken)->postJson("/api/v1/admin/settlements/{$settlementId}/disburse", [
            'mode' => 'imps',
            'utr_number' => 'IMPS9988112233',
        ])->assertCreated()->assertJsonPath('data.utr_number', 'IMPS9988112233');

        // 9. Signed Razorpay webhook idempotency verification
        $balanceOrder = $asToken($custToken)->postJson('/api/v1/customer/payments/razorpay/order', [
            'booking_id' => $bookingId,
            'stage' => 'balance',
        ])->assertCreated()->json('data.razorpay_order_id');

        $webhookPayload = [
            'event_id' => 'evt_test_balance_001',
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_bal_001',
                        'order_id' => $balanceOrder,
                    ],
                ],
            ],
        ];
        $rawBody = json_encode($webhookPayload);
        $whSig = hash_hmac('sha256', $rawBody, 'test_webhook_secret_only');

        $this->call('POST', '/api/v1/webhooks/razorpay', [], [], [], [
            'HTTP_X-Razorpay-Signature' => $whSig,
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody)->assertOk()->assertJsonPath('data.status', 'processed');

        $this->call('POST', '/api/v1/webhooks/razorpay', [], [], [], [
            'HTTP_X-Razorpay-Signature' => $whSig,
            'CONTENT_TYPE' => 'application/json',
        ], $rawBody)->assertOk()->assertJsonPath('data.status', 'already_processed');

        $this->assertEquals('fully_paid', Booking::findOrFail($bookingId)->payment_status);
    }

    public function test_customer_instant_booking_is_immediately_visible_and_claimable_in_driver_app(): void
    {
        $custOtp = $this->postJson('/api/v1/auth/otp/request', ['phone' => '9876543210', 'role_hint' => 'customer'])->json('data.dev_otp_preview');
        $custToken = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876543210', 'otp' => $custOtp, 'role' => 'customer'])->json('data.token');

        $drvOtp = $this->postJson('/api/v1/auth/otp/request', ['phone' => '9876511111', 'role_hint' => 'driver'])->json('data.dev_otp_preview');
        $drvToken = $this->postJson('/api/v1/auth/otp/verify', ['phone' => '9876511111', 'otp' => $drvOtp, 'role' => 'driver'])->json('data.token');

        $vtypeId = $this->getJson('/api/v1/public/catalog/vehicle-types')->json('data.4.id');

        $asToken = function (string $token) {
            auth()->forgetGuards();

            return $this->withToken($token);
        };

        $bookRes = $asToken($custToken)->postJson('/api/v1/customer/loads', [
            'vehicle_type_id' => $vtypeId,
            'booking_mode' => 'instant',
            'pickup_city' => 'Bengaluru',
            'pickup_address' => 'Electronic City Phase 1',
            'drop_city' => 'Chennai',
            'drop_address' => 'Oragadam Industrial Corridor',
            'cargo_type' => 'EV Battery Modules',
            'cargo_weight_tonnes' => 14.5,
            'pickup_scheduled_at' => now()->addHours(4)->toIso8601String(),
        ])->assertCreated();

        $bookingId = $bookRes->json('data.booking.id');
        $bookingNumber = $bookRes->json('data.booking.booking_number');

        // Driver app immediately sees the incoming customer booking request & notification
        $driverFeed = $asToken($drvToken)->getJson('/api/v1/driver/requests')->assertOk();
        $incomingNumbers = collect($driverFeed->json('data.incoming_booking_requests'))->pluck('booking_number')->all();
        $this->assertContains($bookingNumber, $incomingNumbers);

        $driverNotifs = $asToken($drvToken)->getJson('/api/v1/driver/notifications')->assertOk();
        $this->assertNotEmpty($driverNotifs->json('data'));

        // Driver accepts/claims booking directly from Driver App
        $claimRes = $asToken($drvToken)->postJson("/api/v1/driver/requests/{$bookingId}/accept")
            ->assertCreated()
            ->assertJsonPath('data.current_stage', 'en_route_pickup');

        // Customer immediately sees assigned driver, vehicle, and updated booking status
        $asToken($custToken)->getJson("/api/v1/customer/bookings/{$bookingId}")
            ->assertOk()
            ->assertJsonPath('data.status', 'driver_assigned')
            ->assertJsonPath('data.active_assignment.id', $claimRes->json('data.id'))
            ->assertJsonPath('data.active_assignment.current_stage', 'en_route_pickup');
    }
}
