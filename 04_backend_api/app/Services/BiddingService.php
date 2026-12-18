<?php

namespace App\Services;

use App\Events\BidPlacedEvent;
use App\Events\BookingRequestCreatedEvent;
use App\Events\BookingStatusUpdatedEvent;
use App\Models\Driver;
use App\Models\Auction;
use App\Models\Bid;
use App\Models\BidRevision;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\Invoice;
use App\Models\SystemSetting;
use App\Models\Transporter;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class BiddingService
{
    public function __construct(private NotificationService $notifications) {}

    public function submitOrUpdateBid(Auction $auction, Transporter $transporter, array $data): Bid
    {
        if ($auction->status !== 'live' || $auction->ends_at->isPast()) {
            throw new RuntimeException('Auction is no longer open for bidding.');
        }

        return DB::transaction(function () use ($auction, $transporter, $data) {
            $existing = Bid::where('auction_id', $auction->id)
                ->where('transporter_id', $transporter->id)
                ->first();

            if ($existing) {
                $previousAmount = $existing->amount;
                $existing->update([
                    'amount' => $data['amount'],
                    'vehicle_id' => $data['vehicle_id'] ?? $existing->vehicle_id,
                    'transit_hours_estimate' => $data['transit_hours_estimate'] ?? $existing->transit_hours_estimate,
                    'notes' => $data['notes'] ?? $existing->notes,
                    'is_return_load_offer' => (bool) ($data['is_return_load_offer'] ?? $existing->is_return_load_offer),
                    'revision_count' => $existing->revision_count + 1,
                    'status' => 'revised',
                ]);

                BidRevision::create([
                    'bid_id' => $existing->id,
                    'previous_amount' => $previousAmount,
                    'new_amount' => $data['amount'],
                    'reason' => $data['revision_reason'] ?? 'Competitive price revision',
                    'revised_at' => now(),
                ]);

                $bid = $existing->fresh();
            } else {
                $bid = Bid::create([
                    'auction_id' => $auction->id,
                    'load_id' => $auction->load_id,
                    'transporter_id' => $transporter->id,
                    'vehicle_id' => $data['vehicle_id'] ?? null,
                    'amount' => $data['amount'],
                    'transit_hours_estimate' => $data['transit_hours_estimate'] ?? null,
                    'notes' => $data['notes'] ?? null,
                    'is_return_load_offer' => (bool) ($data['is_return_load_offer'] ?? false),
                    'status' => 'active',
                ]);
            }

            $lowest = Bid::where('auction_id', $auction->id)
                ->whereNotIn('status', ['withdrawn', 'rejected'])
                ->min('amount');

            $count = Bid::where('auction_id', $auction->id)
                ->whereNotIn('status', ['withdrawn', 'rejected'])
                ->count();

            $auction->update([
                'lowest_bid_amount' => $lowest,
                'bids_count' => $count,
            ]);

            $auction->loadMissing('loadRecord.customer.user');
            if ($auction->loadRecord?->customer?->user_id) {
                $this->notifications->notify(
                    $auction->loadRecord->customer->user_id,
                    'bidding',
                    'New Freight Quotation Received',
                    sprintf('%s quoted ₹%s for %s → %s', $transporter->company_name, number_format($bid->amount, 0), $auction->loadRecord->pickup_city, $auction->loadRecord->drop_city),
                    ['load_id' => $auction->load_id, 'bid_id' => $bid->id]
                );
            }

            event(new BidPlacedEvent($bid));

            return $bid;
        });
    }

    public function awardBid(Bid $bid, int $customerId): Booking
    {
        return DB::transaction(function () use ($bid, $customerId) {
            $auction = Auction::with('loadRecord')->lockForUpdate()->findOrFail($bid->auction_id);
            $load = $auction->loadRecord;

            if (! $load || $load->customer_id !== $customerId) {
                throw new RuntimeException('Unauthorized to award this quotation.');
            }

            if ($auction->status === 'awarded' || $load->booking()->exists()) {
                throw new RuntimeException('Load has already been awarded and booked.');
            }

            $bid->update(['status' => 'accepted']);

            Bid::where('auction_id', $auction->id)
                ->where('id', '!=', $bid->id)
                ->whereNotIn('status', ['withdrawn'])
                ->update(['status' => 'rejected']);

            $auction->update([
                'status' => 'awarded',
                'winning_bid_id' => $bid->id,
                'lowest_bid_amount' => $bid->amount,
            ]);

            $load->update(['status' => 'booked']);

            $gstPercent = (float) SystemSetting::getValue('gst_freight_percent', 12);
            $advancePercent = (int) SystemSetting::getValue('default_advance_percent', 90);
            $baseFreight = (float) $bid->amount;
            $gstAmount = round($baseFreight * ($gstPercent / 100), 2);
            $totalAmount = round($baseFreight + $gstAmount, 2);
            $advanceAmount = round($totalAmount * ($advancePercent / 100), 2);
            $balanceAmount = round($totalAmount - $advanceAmount, 2);

            $booking = Booking::create([
                'booking_number' => 'BK-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                'load_id' => $load->id,
                'customer_id' => $customerId,
                'transporter_id' => $bid->transporter_id,
                'winning_bid_id' => $bid->id,
                'booking_type' => $load->booking_mode,
                'base_freight_amount' => $baseFreight,
                'gst_amount' => $gstAmount,
                'total_amount' => $totalAmount,
                'advance_percentage' => $advancePercent,
                'advance_amount' => $advanceAmount,
                'balance_amount' => $balanceAmount,
                'payment_status' => 'advance_pending',
                'status' => 'confirmed',
                'confirmed_at' => now(),
            ]);

            $this->createCommissionAndInvoice($booking, $bid->transporter);

            $bid->loadMissing('transporter.user');
            if ($bid->transporter?->user_id) {
                $this->notifications->notify(
                    $bid->transporter->user_id,
                    'booking',
                    'Quotation Awarded — Assign Truck & Driver',
                    sprintf('Your quotation of ₹%s for %s won! Booking %s confirmed.', number_format($baseFreight, 0), $load->load_number, $booking->booking_number),
                    ['booking_id' => $booking->id]
                );

                foreach (Driver::where('transporter_id', $bid->transporter_id)->get() as $drv) {
                    $this->notifications->notify(
                        $drv->user_id,
                        'booking_request',
                        'Confirmed Fleet Trip Ready',
                        sprintf('Booking %s (%s → %s) awarded to %s.', $booking->booking_number, $load->pickup_city, $load->drop_city, $bid->transporter->company_name),
                        ['booking_id' => $booking->id, 'load_id' => $load->id],
                        false
                    );
                }
            }

            event(new BookingStatusUpdatedEvent($booking, 'confirmed'));
            event(new BookingRequestCreatedEvent($load->load('vehicleType'), $booking));

            return $booking->load(['loadRecord.vehicleType', 'transporter', 'commission', 'invoices']);
        });
    }

    public function createCommissionAndInvoice(Booking $booking, ?Transporter $transporter): void
    {
        if ($transporter) {
            $rate = $transporter->commission_rate_override ?? (float) SystemSetting::getValue('platform_commission_percent', 6.5);
            $commissionAmt = round($booking->base_freight_amount * ($rate / 100), 2);
            $gstOnComm = round($commissionAmt * 0.18, 2);
            $netPayable = round($booking->base_freight_amount - $commissionAmt, 2);

            Commission::firstOrCreate(
                ['booking_id' => $booking->id],
                [
                    'transporter_id' => $transporter->id,
                    'gross_freight_amount' => $booking->base_freight_amount,
                    'commission_rate_percent' => $rate,
                    'commission_amount' => $commissionAmt,
                    'gst_on_commission' => $gstOnComm,
                    'tds_deducted' => 0,
                    'net_transporter_payable' => $netPayable,
                    'status' => 'accrued',
                ]
            );
        }

        $halfGst = round($booking->gst_amount / 2, 2);
        Invoice::firstOrCreate(
            ['booking_id' => $booking->id],
            [
                'invoice_number' => 'INV-' . now()->format('Ym') . '-' . str_pad((string) $booking->id, 5, '0', STR_PAD_LEFT),
                'customer_id' => $booking->customer_id,
                'sac_code' => '996511',
                'subtotal' => $booking->base_freight_amount,
                'cgst_amount' => $halfGst,
                'sgst_amount' => round($booking->gst_amount - $halfGst, 2),
                'igst_amount' => 0,
                'total_amount' => $booking->total_amount,
                'status' => 'issued',
                'issued_at' => now(),
            ]
        );
    }
}
