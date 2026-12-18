<?php

namespace App\Http\Controllers\Api\V1\Customer;

use App\Events\BookingRequestCreatedEvent;
use App\Events\BookingStatusUpdatedEvent;
use App\Events\LoadPublishedEvent;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreLoadRequest;
use App\Models\Auction;
use App\Models\Bid;
use App\Models\Booking;
use App\Models\Driver;
use App\Models\Load;
use App\Models\LoadItem;
use App\Models\LoadStop;
use App\Models\Review;
use App\Models\SystemSetting;
use App\Services\BiddingService;
use App\Services\DocumentComplianceService;
use App\Services\GeospatialService;
use App\Services\NotificationService;
use App\Services\PricingEngineService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class CustomerLoadBookingController extends Controller
{
    public function profile(Request $request): JsonResponse
    {
        $customer = $request->user()->customer()->with('businessProfile')->firstOrFail();

        return response()->json(['data' => $customer]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        $validated = $request->validate([
            'company_name' => ['sometimes', 'string', 'max:180'],
            'payment_terms' => ['sometimes', 'in:advance_90_10,advance_100'],
        ]);
        $customer->update($validated);

        return response()->json(['message' => 'Profile updated.', 'data' => $customer->fresh('businessProfile')]);
    }

    public function loads(Request $request): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        $loads = Load::with(['vehicleType', 'auction', 'booking'])
            ->where('customer_id', $customer->id)
            ->latest('id')
            ->paginate(20);

        return response()->json($loads);
    }

    public function storeLoad(
        StoreLoadRequest $request,
        PricingEngineService $pricing,
        GeospatialService $geospatial,
        BiddingService $biddingService,
        NotificationService $notifications,
    ): JsonResponse {
        $customer = $request->user()->customer()->firstOrFail();
        $data = $request->validated();

        $quote = $pricing->calculateFreightQuote([
            'origin_city' => $data['pickup_city'],
            'destination_city' => $data['drop_city'],
            'vehicle_type_id' => $data['vehicle_type_id'],
            'origin_lat' => $data['pickup_lat'] ?? null,
            'origin_lng' => $data['pickup_lng'] ?? null,
            'destination_lat' => $data['drop_lat'] ?? null,
            'destination_lng' => $data['drop_lng'] ?? null,
            'is_part_load' => (bool) ($data['is_part_load'] ?? ($data['booking_mode'] === 'part_load')),
        ]);

        $route = $quote['route'];
        $estimatedPrice = $quote['pricing']['median_freight'];

        $result = DB::transaction(function () use ($customer, $data, $route, $estimatedPrice, $biddingService, $quote, $notifications) {
            $isInstant = $data['booking_mode'] === 'instant';
            $load = Load::create([
                'load_number' => 'LD-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                'customer_id' => $customer->id,
                'vehicle_type_id' => $data['vehicle_type_id'],
                'booking_mode' => $data['booking_mode'],
                'pickup_city' => $route['origin_city'],
                'pickup_state' => $data['pickup_state'] ?? null,
                'pickup_address' => $data['pickup_address'],
                'pickup_lat' => $route['origin_lat'],
                'pickup_lng' => $route['origin_lng'],
                'drop_city' => $route['destination_city'],
                'drop_state' => $data['drop_state'] ?? null,
                'drop_address' => $data['drop_address'],
                'drop_lat' => $route['destination_lat'],
                'drop_lng' => $route['destination_lng'],
                'distance_km' => $route['distance_km'],
                'cargo_type' => $data['cargo_type'],
                'cargo_weight_tonnes' => $data['cargo_weight_tonnes'],
                'cargo_value' => $data['cargo_value'] ?? null,
                'is_part_load' => (bool) ($data['is_part_load'] ?? ($data['booking_mode'] === 'part_load')),
                'is_return_load_eligible' => (bool) ($data['is_return_load_eligible'] ?? true),
                'bulk_lot_code' => $data['bulk_lot_code'] ?? null,
                'pickup_scheduled_at' => $data['pickup_scheduled_at'],
                'estimated_price' => $estimatedPrice,
                'target_budget' => $data['target_budget'] ?? $estimatedPrice,
                'special_instructions' => $data['special_instructions'] ?? null,
                'status' => $isInstant ? 'booked' : 'bidding',
            ]);

            LoadStop::insert([
                [
                    'load_id' => $load->id,
                    'stop_sequence' => 1,
                    'stop_type' => 'pickup',
                    'city' => $load->pickup_city,
                    'address' => $load->pickup_address,
                    'lat' => $load->pickup_lat,
                    'lng' => $load->pickup_lng,
                    'created_at' => now(),
                ],
                [
                    'load_id' => $load->id,
                    'stop_sequence' => 2,
                    'stop_type' => 'drop',
                    'city' => $load->drop_city,
                    'address' => $load->drop_address,
                    'lat' => $load->drop_lat,
                    'lng' => $load->drop_lng,
                    'created_at' => now(),
                ],
            ]);

            foreach ($data['items'] ?? [] as $item) {
                LoadItem::create([
                    'load_id' => $load->id,
                    'item_name' => $item['item_name'],
                    'weight_kg' => $item['weight_kg'],
                ]);
            }

            if ($isInstant) {
                $gstPercent = (float) SystemSetting::getValue('gst_freight_percent', 12);
                $advancePercent = (int) SystemSetting::getValue('default_advance_percent', 90);
                $gstAmount = round($estimatedPrice * ($gstPercent / 100), 2);
                $totalAmount = round($estimatedPrice + $gstAmount, 2);
                $advanceAmount = round($totalAmount * ($advancePercent / 100), 2);

                $booking = Booking::create([
                    'booking_number' => 'BK-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                    'load_id' => $load->id,
                    'customer_id' => $customer->id,
                    'booking_type' => 'instant',
                    'base_freight_amount' => $estimatedPrice,
                    'gst_amount' => $gstAmount,
                    'total_amount' => $totalAmount,
                    'advance_percentage' => $advancePercent,
                    'advance_amount' => $advanceAmount,
                    'balance_amount' => round($totalAmount - $advanceAmount, 2),
                    'payment_status' => 'advance_pending',
                    'status' => 'pending_transporter',
                ]);

                $biddingService->createCommissionAndInvoice($booking, null);
                $customer->increment('total_bookings');

                foreach (Driver::where('availability_status', 'available')->limit(20)->get() as $drv) {
                    $notifications->notify(
                        $drv->user_id,
                        'booking_request',
                        'New Instant Truck Booking Request',
                        sprintf('%s booked %s → %s (%s)', $customer->company_name, $load->pickup_city, $load->drop_city, $booking->booking_number),
                        ['booking_id' => $booking->id, 'load_id' => $load->id],
                        false
                    );
                }

                event(new BookingStatusUpdatedEvent($booking, 'pending_transporter'));
                event(new BookingRequestCreatedEvent($load->load('vehicleType'), $booking));

                return ['load' => $load->load(['vehicleType', 'stops']), 'booking' => $booking->load('invoices')];
            }

            $durationHours = (int) ($data['auction_duration_hours'] ?? 24);
            $auction = Auction::create([
                'load_id' => $load->id,
                'auction_code' => 'AUC-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
                'starting_ceiling_price' => $data['target_budget'] ?? $quote['pricing']['market_range_max'],
                'reserve_price' => $quote['pricing']['market_range_min'],
                'starts_at' => now(),
                'ends_at' => now()->addHours($durationHours),
                'status' => 'live',
            ]);

            foreach (Driver::where('availability_status', 'available')->limit(20)->get() as $drv) {
                $notifications->notify(
                    $drv->user_id,
                    'load_request',
                    'New Freight Load Posted',
                    sprintf('%s posted %s → %s (%s MT)', $customer->company_name, $load->pickup_city, $load->drop_city, $load->cargo_weight_tonnes),
                    ['load_id' => $load->id],
                    false
                );
            }

            event(new LoadPublishedEvent($load));
            event(new BookingRequestCreatedEvent($load->load('vehicleType'), null));

            return ['load' => $load->load(['vehicleType', 'stops']), 'auction' => $auction];
        });

        return response()->json([
            'message' => $data['booking_mode'] === 'instant' ? 'Instant truck booking created.' : 'Load published for competitive bidding.',
            'data' => $result,
        ], 201);
    }

    public function showLoad(Request $request, Load $load): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($load->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $load->load([
            'vehicleType',
            'stops',
            'items',
            'auction.bids.transporter.businessProfile',
            'auction.bids.vehicle.vehicleType',
            'booking.activeAssignment.driver',
            'booking.activeAssignment.vehicle',
        ]);

        return response()->json(['data' => $load]);
    }

    public function compareBids(Request $request, Load $load): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($load->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $bids = Bid::with(['transporter.businessProfile', 'vehicle.vehicleType', 'revisions'])
            ->where('load_id', $load->id)
            ->orderBy('amount')
            ->get();

        return response()->json(['data' => $bids]);
    }

    public function acceptBid(Request $request, Bid $bid, BiddingService $biddingService): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();

        try {
            $booking = $biddingService->awardBid($bid, $customer->id);
            $customer->increment('total_bookings');
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Quotation accepted and booking confirmed.',
            'data' => $booking,
        ]);
    }

    public function bookings(Request $request): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        $bookings = Booking::with([
            'loadRecord.vehicleType',
            'transporter',
            'activeAssignment.driver',
            'activeAssignment.vehicle',
            'lorryReceipt',
            'proofOfDelivery',
        ])
            ->where('customer_id', $customer->id)
            ->latest('id')
            ->paginate(20);

        return response()->json($bookings);
    }

    public function showBooking(Request $request, Booking $booking): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($booking->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $booking->load([
            'loadRecord.vehicleType',
            'loadRecord.stops',
            'transporter.businessProfile',
            'activeAssignment.driver',
            'activeAssignment.vehicle',
            'activeAssignment.statusHistory',
            'activeAssignment.latestGpsLocation',
            'payments',
            'invoices',
            'lorryReceipt',
            'ewayBills',
            'proofOfDelivery',
            'documents',
        ]);

        return response()->json(['data' => $booking]);
    }

    public function tracking(Request $request, Booking $booking): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($booking->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $booking->load([
            'loadRecord',
            'activeAssignment.driver',
            'activeAssignment.vehicle',
            'activeAssignment.statusHistory',
            'activeAssignment.gpsLocations' => fn ($q) => $q->latest('recorded_at')->limit(200),
        ]);

        return response()->json([
            'data' => [
                'booking_number' => $booking->booking_number,
                'status' => $booking->status,
                'load' => $booking->loadRecord,
                'assignment' => $booking->activeAssignment,
                'latest_location' => $booking->activeAssignment?->gpsLocations?->first(),
                'trail' => $booking->activeAssignment?->gpsLocations?->reverse()->values() ?? [],
                'status_history' => $booking->activeAssignment?->statusHistory ?? [],
            ],
        ]);
    }

    public function registerEwayBill(Request $request, Booking $booking, DocumentComplianceService $docs): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($booking->customer_id !== $customer->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'eway_bill_number' => ['required', 'string', 'min:10', 'max:20'],
            'invoice_value' => ['nullable', 'numeric', 'min:0'],
            'valid_until' => ['nullable', 'date'],
        ]);

        $record = $docs->registerEwayBill($booking, $validated, $request->user()->id);

        return response()->json(['message' => 'E-Way Bill linked to shipment.', 'data' => $record], 201);
    }

    public function submitReview(Request $request, Booking $booking): JsonResponse
    {
        $customer = $request->user()->customer()->firstOrFail();
        if ($booking->customer_id !== $customer->id || ! $booking->transporter) {
            return response()->json(['message' => 'Cannot review this booking.'], 422);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'punctuality_rating' => ['nullable', 'integer', 'between:1,5'],
            'communication_rating' => ['nullable', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:600'],
        ]);

        $review = Review::create([
            'booking_id' => $booking->id,
            'reviewer_user_id' => $request->user()->id,
            'reviewee_user_id' => $booking->transporter->user_id,
            'rating' => $validated['rating'],
            'punctuality_rating' => $validated['punctuality_rating'] ?? $validated['rating'],
            'communication_rating' => $validated['communication_rating'] ?? $validated['rating'],
            'comment' => $validated['comment'] ?? null,
            'created_at' => now(),
        ]);

        $avg = Review::where('reviewee_user_id', $booking->transporter->user_id)->avg('rating');
        $booking->transporter->update(['rating_avg' => round((float) $avg, 2)]);

        return response()->json(['message' => 'Review submitted.', 'data' => $review], 201);
    }
}
