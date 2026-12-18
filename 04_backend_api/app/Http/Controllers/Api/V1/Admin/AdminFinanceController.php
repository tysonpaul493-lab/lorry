<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Refund;
use App\Models\Settlement;
use App\Services\AuditService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class AdminFinanceController extends Controller
{
    public function payments(): JsonResponse
    {
        return response()->json(Payment::with(['booking', 'customer'])->latest('id')->paginate(25));
    }

    public function commissions(): JsonResponse
    {
        return response()->json(Commission::with(['booking', 'transporter'])->latest('id')->paginate(25));
    }

    public function settlements(): JsonResponse
    {
        return response()->json(Settlement::with(['transporter', 'booking', 'payouts'])->latest('id')->paginate(25));
    }

    public function disburseSettlement(Request $request, Settlement $settlement, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'mode' => ['required', 'in:imps,neft,rtgs,upi,razorpayx'],
            'utr_number' => ['required', 'string', 'max:64'],
        ]);

        if (! in_array($settlement->status, ['eligible', 'approved'], true)) {
            return response()->json(['message' => 'Settlement must have verified POD before disbursement.'], 422);
        }

        $payout = DB::transaction(function () use ($settlement, $validated, $request) {
            $settlement->update([
                'status' => 'paid',
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
            ]);

            Commission::where('booking_id', $settlement->booking_id)->update(['status' => 'settled']);

            return Payout::create([
                'payout_reference' => 'PO-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                'settlement_id' => $settlement->id,
                'transporter_id' => $settlement->transporter_id,
                'amount' => $settlement->net_amount,
                'mode' => $validated['mode'],
                'utr_number' => $validated['utr_number'],
                'status' => 'completed',
                'disbursed_at' => now(),
            ]);
        });

        $audit->log($request->user()->id, 'settlement.paid', 'Settlement', $settlement->id, null, $payout->toArray(), $request);

        return response()->json(['message' => 'Transporter payout recorded.', 'data' => $payout], 201);
    }

    public function invoices(): JsonResponse
    {
        return response()->json(Invoice::with(['booking', 'customer'])->latest('id')->paginate(25));
    }

    public function refunds(): JsonResponse
    {
        return response()->json(Refund::with(['payment', 'booking'])->latest('id')->paginate(25));
    }

    public function issueRefund(Request $request, Payment $payment, RazorpayService $razorpay): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:1', 'max:' . $payment->amount],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        try {
            $refund = $razorpay->initiateRefund($payment, (float) $validated['amount'], $validated['reason'], $request->user()->id);
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['message' => 'Refund processed.', 'data' => $refund], 201);
    }

    public function exportReportCsv(Request $request)
    {
        $type = (string) $request->query('type', 'bookings');
        $filename = 'fr8pulse-' . $type . '-' . now()->format('Ymd-His') . '.csv';

        $headers = [
            'Content-Type' => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ];

        $callback = function () use ($type) {
            $handle = fopen('php://output', 'w');
            if ($type === 'payments') {
                fputcsv($handle, ['Reference', 'Booking', 'Stage', 'Order ID', 'Payment ID', 'Amount', 'Status', 'Verified']);
                Payment::with('booking')->chunk(200, function ($rows) use ($handle) {
                    foreach ($rows as $row) {
                        fputcsv($handle, [
                            $row->payment_reference,
                            $row->booking?->booking_number,
                            $row->stage,
                            $row->razorpay_order_id,
                            $row->razorpay_payment_id,
                            $row->amount,
                            $row->status,
                            $row->signature_verified ? 'YES' : 'NO',
                        ]);
                    }
                });
            } else {
                fputcsv($handle, ['Booking Number', 'Customer', 'Transporter', 'Route', 'Total Amount', 'Paid Amount', 'Payment Status', 'Status']);
                Booking::with(['customer', 'transporter', 'loadRecord'])->chunk(200, function ($rows) use ($handle) {
                    foreach ($rows as $row) {
                        fputcsv($handle, [
                            $row->booking_number,
                            $row->customer?->company_name,
                            $row->transporter?->company_name ?? 'Unassigned',
                            ($row->loadRecord?->pickup_city ?? '') . ' -> ' . ($row->loadRecord?->drop_city ?? ''),
                            $row->total_amount,
                            $row->paid_amount,
                            $row->payment_status,
                            $row->status,
                        ]);
                    }
                });
            }
            fclose($handle);
        };

        return response()->stream($callback, 200, $headers);
    }
}
