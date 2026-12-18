<?php

namespace App\Http\Controllers\Api\V1\Customer;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Invoice;
use App\Models\Notification;
use App\Models\SupportTicket;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Throwable;

class CustomerPaymentController extends Controller
{
    public function createOrder(Request $request, RazorpayService $razorpay): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        $validated = $request->validate([
            'booking_id' => ['required', 'integer', 'exists:bookings,id'],
            'stage' => ['required', 'in:advance,balance,full'],
        ]);

        $booking = Booking::findOrFail($validated['booking_id']);
        if ($booking->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        try {
            $order = $razorpay->createOrder($booking, $validated['stage']);
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['data' => $order], 201);
    }

    public function verifyPayment(Request $request, RazorpayService $razorpay): JsonResponse
    {
        $validated = $request->validate([
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['required', 'string'],
            'razorpay_signature' => ['required', 'string'],
        ]);

        try {
            $payment = $razorpay->verifyPaymentSignature(
                $validated['razorpay_order_id'],
                $validated['razorpay_payment_id'],
                $validated['razorpay_signature']
            );
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Payment verified and recorded.',
            'data' => $payment,
        ]);
    }

    public function invoices(Request $request): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        $invoices = Invoice::with('booking.loadRecord')
            ->where('customer_id', $customer->id)
            ->latest('id')
            ->paginate(20);

        return response()->json($invoices);
    }

    public function notifications(Request $request): JsonResponse
    {
        $items = Notification::where('user_id', $request->user()->id)
            ->latest('id')
            ->limit(50)
            ->get();

        return response()->json(['data' => $items]);
    }

    public function markNotificationRead(Request $request, Notification $notification): JsonResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }
        $notification->update(['read_at' => now()]);

        return response()->json(['message' => 'Marked as read.']);
    }

    public function supportTickets(Request $request): JsonResponse
    {
        $tickets = SupportTicket::where('user_id', $request->user()->id)->latest('id')->get();

        return response()->json(['data' => $tickets]);
    }

    public function storeSupportTicket(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'booking_id' => ['nullable', 'integer', 'exists:bookings,id'],
            'category' => ['required', 'in:booking,payment,tracking,pod,gst_invoice,general'],
            'priority' => ['sometimes', 'in:low,medium,high,critical'],
            'subject' => ['required', 'string', 'max:180'],
            'description' => ['required', 'string', 'max:3000'],
        ]);

        $ticket = SupportTicket::create([
            'ticket_number' => 'TKT-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
            'user_id' => $request->user()->id,
            'booking_id' => $validated['booking_id'] ?? null,
            'category' => $validated['category'],
            'priority' => $validated['priority'] ?? 'medium',
            'subject' => $validated['subject'],
            'description' => $validated['description'],
            'status' => 'open',
        ]);

        return response()->json(['message' => 'Support ticket created.', 'data' => $ticket], 201);
    }
}
