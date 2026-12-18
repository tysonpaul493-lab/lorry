<?php

namespace App\Services;

use App\Events\BookingStatusUpdatedEvent;
use App\Models\Booking;
use App\Models\Payment;
use App\Models\PaymentEvent;
use App\Models\Refund;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Razorpay\Api\Api;
use RuntimeException;

class RazorpayService
{
    public function __construct(
        private NotificationService $notifications,
        private AuditService $audit,
    ) {}

    public function createOrder(Booking $booking, string $stage): array
    {
        $amount = match ($stage) {
            'advance' => $booking->advance_amount,
            'balance' => max(0.0, round($booking->total_amount - $booking->paid_amount, 2)),
            'full' => max(0.0, round($booking->total_amount - $booking->paid_amount, 2)),
            default => throw new RuntimeException('Invalid payment stage.'),
        };

        if ($amount <= 0) {
            throw new RuntimeException('No pending balance due for this booking stage.');
        }

        $amountPaise = (int) round($amount * 100);
        $receipt = 'FR8_' . $booking->id . '_' . strtoupper($stage) . '_' . Str::upper(Str::random(4));

        $keyId = (string) config('services.razorpay.key_id');
        $keySecret = (string) config('services.razorpay.key_secret');

        if ($keyId !== '' && $keySecret !== '' && ! str_starts_with($keyId, 'rzp_test_sandbox_')) {
            $api = new Api($keyId, $keySecret);
            $rpOrder = $api->order->create([
                'receipt' => $receipt,
                'amount' => $amountPaise,
                'currency' => 'INR',
                'notes' => [
                    'booking_id' => (string) $booking->id,
                    'booking_number' => $booking->booking_number,
                    'stage' => $stage,
                ],
            ]);
            $orderId = (string) $rpOrder['id'];
        } else {
            // Test/Local order ID generated server-side while still enforcing HMAC signature verification
            $orderId = 'order_' . Str::lower(Str::random(14));
        }

        $payment = Payment::create([
            'payment_reference' => 'PAY-' . now()->format('ymd') . '-' . strtoupper(Str::random(6)),
            'booking_id' => $booking->id,
            'customer_id' => $booking->customer_id,
            'stage' => $stage,
            'gateway' => 'razorpay',
            'razorpay_order_id' => $orderId,
            'amount' => $amount,
            'currency' => 'INR',
            'status' => 'created',
            'signature_verified' => false,
            'metadata' => ['receipt' => $receipt, 'amount_paise' => $amountPaise],
        ]);

        return [
            'payment_id' => $payment->id,
            'payment_reference' => $payment->payment_reference,
            'razorpay_order_id' => $orderId,
            'razorpay_key_id' => $keyId !== '' ? $keyId : 'rzp_test_configure_in_env',
            'amount' => $amount,
            'amount_paise' => $amountPaise,
            'currency' => 'INR',
            'stage' => $stage,
        ];
    }

    public function verifyPaymentSignature(string $orderId, string $paymentId, string $signature): Payment
    {
        $payment = Payment::where('razorpay_order_id', $orderId)->firstOrFail();

        $keySecret = (string) config('services.razorpay.key_secret');
        if ($keySecret === '') {
            throw new RuntimeException('RAZORPAY_KEY_SECRET is not configured on the server.');
        }

        $expectedSignature = hash_hmac('sha256', $orderId . '|' . $paymentId, $keySecret);
        if (! hash_equals($expectedSignature, $signature)) {
            $payment->update([
                'status' => 'failed',
                'failure_reason' => 'HMAC signature verification failed.',
            ]);
            throw new RuntimeException('Razorpay payment signature verification failed.');
        }

        return DB::transaction(function () use ($payment, $paymentId, $signature) {
            if ($payment->signature_verified && $payment->status === 'captured') {
                return $payment;
            }

            $payment->update([
                'razorpay_payment_id' => $paymentId,
                'razorpay_signature' => $signature,
                'status' => 'captured',
                'signature_verified' => true,
                'verified_at' => now(),
            ]);

            $this->reconcileBookingPayment($payment->booking);

            return $payment->fresh('booking');
        });
    }

    public function handleWebhook(string $rawPayload, string $signatureHeader, array $payload): array
    {
        $webhookSecret = (string) config('services.razorpay.webhook_secret');
        if ($webhookSecret === '') {
            throw new RuntimeException('RAZORPAY_WEBHOOK_SECRET is not configured.');
        }

        $expected = hash_hmac('sha256', $rawPayload, $webhookSecret);
        if (! hash_equals($expected, $signatureHeader)) {
            throw new RuntimeException('Invalid Razorpay webhook signature.');
        }

        $eventId = (string) ($payload['event_id'] ?? $payload['payload']['payment']['entity']['id'] . '_' . ($payload['event'] ?? 'unknown'));
        $existingEvent = PaymentEvent::where('gateway_event_id', $eventId)->first();
        if ($existingEvent) {
            return ['status' => 'already_processed', 'event_id' => $eventId];
        }

        $orderId = data_get($payload, 'payload.payment.entity.order_id');
        $rpPaymentId = data_get($payload, 'payload.payment.entity.id');
        $payment = $orderId ? Payment::where('razorpay_order_id', $orderId)->first() : null;

        DB::transaction(function () use ($payment, $eventId, $payload, $rpPaymentId) {
            PaymentEvent::create([
                'payment_id' => $payment?->id,
                'gateway_event_id' => $eventId,
                'event_type' => (string) ($payload['event'] ?? 'unknown'),
                'signature_valid' => true,
                'payload' => $payload,
                'processed_at' => now(),
                'created_at' => now(),
            ]);

            if ($payment && ($payload['event'] ?? '') === 'payment.captured') {
                $payment->update([
                    'razorpay_payment_id' => $rpPaymentId ?: $payment->razorpay_payment_id,
                    'status' => 'captured',
                    'signature_verified' => true,
                    'verified_at' => $payment->verified_at ?? now(),
                ]);
                $this->reconcileBookingPayment($payment->booking);
            } elseif ($payment && ($payload['event'] ?? '') === 'payment.failed') {
                $payment->update([
                    'status' => 'failed',
                    'failure_reason' => (string) data_get($payload, 'payload.payment.entity.error_description', 'Gateway failure'),
                ]);
            }
        });

        return ['status' => 'processed', 'event_id' => $eventId];
    }

    public function initiateRefund(Payment $payment, float $amount, string $reason, int $adminUserId): Refund
    {
        if (! $payment->signature_verified || $payment->status !== 'captured') {
            throw new RuntimeException('Cannot refund an unverified or uncaptured payment.');
        }

        $keyId = (string) config('services.razorpay.key_id');
        $keySecret = (string) config('services.razorpay.key_secret');
        $rpRefundId = 'rfnd_' . Str::lower(Str::random(14));

        if ($keyId !== '' && $keySecret !== '' && $payment->razorpay_payment_id && ! str_starts_with($keyId, 'rzp_test_sandbox_')) {
            $api = new Api($keyId, $keySecret);
            $rpRefund = $api->payment->fetch($payment->razorpay_payment_id)->refund([
                'amount' => (int) round($amount * 100),
                'notes' => ['reason' => $reason],
            ]);
            $rpRefundId = (string) $rpRefund['id'];
        }

        $refund = Refund::create([
            'payment_id' => $payment->id,
            'booking_id' => $payment->booking_id,
            'razorpay_refund_id' => $rpRefundId,
            'amount' => $amount,
            'reason' => $reason,
            'status' => 'processed',
            'initiated_by' => $adminUserId,
            'processed_at' => now(),
        ]);

        if ($amount >= $payment->amount) {
            $payment->update(['status' => 'refunded']);
        }

        $this->reconcileBookingPayment($payment->booking);
        $this->audit->log($adminUserId, 'refund.processed', 'Refund', $refund->id, null, $refund->toArray());

        return $refund;
    }

    protected function reconcileBookingPayment(Booking $booking): void
    {
        $capturedSum = (float) $booking->payments()->where('status', 'captured')->where('signature_verified', true)->sum('amount');
        $refundedSum = (float) Refund::where('booking_id', $booking->id)->where('status', 'processed')->sum('amount');
        $netPaid = max(0.0, round($capturedSum - $refundedSum, 2));

        $paymentStatus = 'advance_pending';
        if ($refundedSum > 0 && $netPaid <= 0) {
            $paymentStatus = 'refunded';
        } elseif ($netPaid >= $booking->total_amount - 0.01) {
            $paymentStatus = 'fully_paid';
        } elseif ($netPaid >= $booking->advance_amount - 0.01) {
            $paymentStatus = 'advance_paid';
        } elseif ($netPaid > 0) {
            $paymentStatus = 'partially_paid';
        }

        $booking->update([
            'paid_amount' => $netPaid,
            'payment_status' => $paymentStatus,
        ]);

        if ($paymentStatus === 'fully_paid') {
            $booking->invoices()->update(['status' => 'paid']);
        }

        event(new BookingStatusUpdatedEvent($booking->fresh(), $booking->status));
    }
}
