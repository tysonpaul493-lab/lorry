<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Auction;
use App\Models\Booking;
use App\Models\BusinessProfile;
use App\Models\Commission;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Models\Load;
use App\Models\ProofOfDelivery;
use App\Models\RouteCatalog;
use App\Models\Settlement;
use App\Models\SupportTicket;
use App\Models\Transporter;
use App\Models\TripAssignment;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Services\AuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminOperationsController extends Controller
{
    public function overview(): JsonResponse
    {
        $activeBookings = Booking::whereNotIn('status', ['completed', 'cancelled'])->count();
        $inTransitTrips = TripAssignment::whereIn('current_stage', ['en_route_pickup', 'arrived_pickup', 'loading_confirmed', 'in_transit', 'arrived_drop'])->count();
        $openLoads = Load::whereIn('status', ['open', 'bidding'])->count();
        $liveAuctions = Auction::where('status', 'live')->count();
        $grossFreightMtd = (float) Booking::where('status', '!=', 'cancelled')->sum('total_amount');
        $commissionMtd = (float) Commission::sum('commission_amount');

        $pendingVerifications =
            BusinessProfile::where('gst_verification_status', 'pending')->count()
            + VehicleDocument::where('verification_status', 'pending')->count()
            + DriverDocument::where('verification_status', 'pending')->count()
            + ProofOfDelivery::where('verification_status', 'pending')->count();

        $openTickets = SupportTicket::whereIn('status', ['open', 'in_progress'])->count();

        $corridorBreakdown = Load::select('pickup_city', 'drop_city', DB::raw('COUNT(*) as trips'), DB::raw('SUM(estimated_price) as revenue'))
            ->groupBy('pickup_city', 'drop_city')
            ->orderByDesc('trips')
            ->limit(6)
            ->get()
            ->map(fn ($r) => [
                'corridor' => $r->pickup_city . ' → ' . $r->drop_city,
                'trips' => (int) $r->trips,
                'revenue' => round((float) $r->revenue, 2),
            ]);

        $statusDist = Booking::select('status', DB::raw('COUNT(*) as count'))
            ->groupBy('status')
            ->get();

        $revenueSeries = Booking::select(
            DB::raw('DATE(created_at) as date'),
            DB::raw('SUM(total_amount) as gross_freight'),
            DB::raw('COUNT(*) as bookings')
        )
            ->groupBy(DB::raw('DATE(created_at)'))
            ->orderBy('date')
            ->limit(14)
            ->get()
            ->map(fn ($row) => [
                'date' => (string) $row->date,
                'gross_freight' => round((float) $row->gross_freight, 2),
                'commission' => round((float) $row->gross_freight * 0.065, 2),
                'bookings' => (int) $row->bookings,
            ]);

        $alerts = SupportTicket::whereIn('status', ['open', 'in_progress'])
            ->latest('id')
            ->limit(6)
            ->get()
            ->map(fn (SupportTicket $t) => [
                'id' => $t->id,
                'type' => $t->category,
                'title' => $t->subject,
                'severity' => $t->priority === 'critical' ? 'critical' : ($t->priority === 'high' ? 'warning' : 'info'),
                'created_at' => $t->created_at?->toIso8601String(),
            ]);

        return response()->json([
            'data' => [
                'kpis' => [
                    'active_bookings' => $activeBookings,
                    'in_transit_trips' => $inTransitTrips,
                    'open_loads' => $openLoads,
                    'live_auctions' => $liveAuctions,
                    'gross_freight_mtd' => round($grossFreightMtd, 2),
                    'platform_commission_mtd' => round($commissionMtd, 2),
                    'pending_verifications' => $pendingVerifications,
                    'open_disputes_and_tickets' => $openTickets,
                ],
                'revenue_series' => $revenueSeries,
                'corridor_breakdown' => $corridorBreakdown,
                'status_distribution' => $statusDist,
                'recent_alerts' => $alerts,
            ],
        ]);
    }

    public function customers(Request $request): JsonResponse
    {
        $q = Customer::with(['user', 'businessProfile'])->latest('id');
        if ($search = $request->query('search')) {
            $q->where('company_name', 'like', '%' . $search . '%');
        }

        return response()->json($q->paginate(25));
    }

    public function transporters(Request $request): JsonResponse
    {
        $q = Transporter::with(['user', 'businessProfile'])->withCount(['vehicles', 'drivers'])->latest('id');
        if ($search = $request->query('search')) {
            $q->where('company_name', 'like', '%' . $search . '%');
        }

        return response()->json($q->paginate(25));
    }

    public function drivers(Request $request): JsonResponse
    {
        $q = Driver::with(['user', 'transporter', 'documents'])->latest('id');
        if ($search = $request->query('search')) {
            $q->where('full_name', 'like', '%' . $search . '%')->orWhere('license_number', 'like', '%' . $search . '%');
        }

        return response()->json($q->paginate(25));
    }

    public function vehicles(Request $request): JsonResponse
    {
        $q = Vehicle::with(['transporter', 'vehicleType', 'documents'])->latest('id');
        if ($search = $request->query('search')) {
            $q->where('registration_number', 'like', '%' . $search . '%');
        }

        return response()->json($q->paginate(25));
    }

    public function pendingVerifications(): JsonResponse
    {
        return response()->json([
            'data' => [
                'business_profiles' => BusinessProfile::with('user')->where('gst_verification_status', 'pending')->get(),
                'vehicle_documents' => VehicleDocument::with('vehicle.transporter')->where('verification_status', 'pending')->get(),
                'driver_documents' => DriverDocument::with('driver.transporter')->where('verification_status', 'pending')->get(),
                'pods' => ProofOfDelivery::with('booking.loadRecord', 'driver')->where('verification_status', 'pending')->get(),
            ],
        ]);
    }

    public function decideVerification(Request $request, AuditService $audit): JsonResponse
    {
        $validated = $request->validate([
            'entity_type' => ['required', 'in:business_profile,vehicle_document,driver_document,pod,transporter,customer,vehicle,driver'],
            'entity_id' => ['required', 'integer'],
            'decision' => ['required', 'in:verified,rejected'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $adminId = $request->user()->id;
        $decision = $validated['decision'];

        switch ($validated['entity_type']) {
            case 'business_profile':
                $bp = BusinessProfile::findOrFail($validated['entity_id']);
                $bp->update([
                    'gst_verification_status' => $decision,
                    'gst_verified_at' => $decision === 'verified' ? now() : null,
                    'rejection_reason' => $validated['reason'] ?? null,
                ]);
                Customer::where('business_profile_id', $bp->id)->update(['kyc_status' => $decision]);
                Transporter::where('business_profile_id', $bp->id)->update([
                    'verification_status' => $decision,
                    'verified_at' => $decision === 'verified' ? now() : null,
                ]);
                break;

            case 'vehicle_document':
                $doc = VehicleDocument::findOrFail($validated['entity_id']);
                $doc->update([
                    'verification_status' => $decision,
                    'verified_by' => $adminId,
                    'verified_at' => now(),
                    'rejection_reason' => $validated['reason'] ?? null,
                ]);
                if ($decision === 'verified') {
                    $doc->vehicle->update(['verification_status' => 'verified']);
                }
                break;

            case 'driver_document':
                $doc = DriverDocument::findOrFail($validated['entity_id']);
                $doc->update([
                    'verification_status' => $decision,
                    'verified_by' => $adminId,
                    'verified_at' => now(),
                    'rejection_reason' => $validated['reason'] ?? null,
                ]);
                if ($decision === 'verified') {
                    $doc->driver->update(['kyc_status' => 'verified']);
                }
                break;

            case 'pod':
                $pod = ProofOfDelivery::findOrFail($validated['entity_id']);
                $pod->update([
                    'verification_status' => $decision === 'verified' ? 'verified' : 'disputed',
                    'verified_by' => $adminId,
                    'verified_at' => now(),
                ]);
                if ($decision === 'verified') {
                    Settlement::where('booking_id', $pod->booking_id)
                        ->where('status', 'pending_pod')
                        ->update(['status' => 'eligible']);
                    $pod->booking->update(['status' => 'completed']);
                }
                break;

            case 'transporter':
                Transporter::findOrFail($validated['entity_id'])->update([
                    'verification_status' => $decision,
                    'verified_at' => $decision === 'verified' ? now() : null,
                ]);
                break;

            case 'customer':
                Customer::findOrFail($validated['entity_id'])->update(['kyc_status' => $decision]);
                break;

            case 'vehicle':
                Vehicle::findOrFail($validated['entity_id'])->update(['verification_status' => $decision]);
                break;

            case 'driver':
                Driver::findOrFail($validated['entity_id'])->update(['kyc_status' => $decision]);
                break;
        }

        $audit->log($adminId, 'verification.' . $decision, $validated['entity_type'], $validated['entity_id'], null, $validated, $request);

        return response()->json(['message' => 'Verification status updated.']);
    }

    public function loads(): JsonResponse
    {
        return response()->json(Load::with(['customer', 'vehicleType', 'auction'])->latest('id')->paginate(25));
    }

    public function bookings(): JsonResponse
    {
        return response()->json(Booking::with(['loadRecord.vehicleType', 'customer', 'transporter', 'activeAssignment.driver', 'activeAssignment.vehicle'])->latest('id')->paginate(25));
    }

    public function auctions(): JsonResponse
    {
        return response()->json(Auction::with(['loadRecord.customer', 'bids.transporter'])->latest('id')->paginate(25));
    }

    public function liveTracking(): JsonResponse
    {
        $trips = TripAssignment::with([
            'booking.loadRecord.vehicleType',
            'driver',
            'vehicle',
            'transporter',
            'latestGpsLocation',
        ])
            ->whereIn('current_stage', ['assigned', 'en_route_pickup', 'arrived_pickup', 'loading_confirmed', 'in_transit', 'arrived_drop'])
            ->get()
            ->map(function (TripAssignment $ta) {
                $load = $ta->booking->loadRecord;
                $loc = $ta->latestGpsLocation;

                return [
                    'trip_assignment_id' => $ta->id,
                    'booking_number' => $ta->booking->booking_number,
                    'vehicle_registration' => $ta->vehicle->registration_number,
                    'vehicle_type' => $load->vehicleType->name ?? '',
                    'driver_name' => $ta->driver->full_name,
                    'driver_phone' => $ta->driver->phone,
                    'transporter_name' => $ta->transporter->company_name,
                    'origin_city' => $load->pickup_city,
                    'destination_city' => $load->drop_city,
                    'current_stage' => $ta->current_stage,
                    'latitude' => $loc?->latitude ?? $ta->driver->current_lat ?? $load->pickup_lat,
                    'longitude' => $loc?->longitude ?? $ta->driver->current_lng ?? $load->pickup_lng,
                    'speed_kmh' => $loc?->speed_kmh,
                    'heading' => $loc?->heading,
                    'eta_minutes' => $ta->eta_minutes,
                    'recorded_at' => $loc?->recorded_at?->toIso8601String(),
                ];
            });

        return response()->json(['data' => $trips]);
    }
}
