<?php

namespace App\Http\Controllers\Api\V1\Transporter;

use App\Events\BookingStatusUpdatedEvent;
use App\Events\DriverAssignedEvent;
use App\Http\Controllers\Controller;
use App\Http\Requests\AssignTripRequest;
use App\Http\Requests\SubmitBidRequest;
use App\Models\Auction;
use App\Models\Bid;
use App\Models\Booking;
use App\Models\Commission;
use App\Models\Driver;
use App\Models\DriverDocument;
use App\Models\Load;
use App\Models\Payout;
use App\Models\Role;
use App\Models\Settlement;
use App\Models\TripAssignment;
use App\Models\TripStatusHistory;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleDocument;
use App\Services\BiddingService;
use App\Services\DocumentComplianceService;
use App\Services\NotificationService;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Throwable;

class TransporterController extends Controller
{
    public function profile(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->with('businessProfile')->firstOrFail();

        return response()->json(['data' => $transporter]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $validated = $request->validate([
            'company_name' => ['sometimes', 'string', 'max:180'],
            'operating_states' => ['sometimes', 'array'],
            'preferred_lanes' => ['sometimes', 'array'],
            'bank_account_name' => ['sometimes', 'nullable', 'string', 'max:140'],
            'bank_account_number' => ['sometimes', 'nullable', 'string', 'max:40'],
            'bank_ifsc' => ['sometimes', 'nullable', 'string', 'max:15'],
            'upi_id' => ['sometimes', 'nullable', 'string', 'max:120'],
        ]);
        $transporter->update($validated);

        return response()->json(['message' => 'Transporter profile updated.', 'data' => $transporter->fresh('businessProfile')]);
    }

    public function vehicles(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $vehicles = Vehicle::with(['vehicleType', 'documents'])
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->get();

        return response()->json(['data' => $vehicles]);
    }

    public function storeVehicle(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $validated = $request->validate([
            'vehicle_type_id' => ['required', 'integer', 'exists:vehicle_types,id'],
            'registration_number' => ['required', 'string', 'max:20', 'unique:vehicles,registration_number'],
            'make_model' => ['nullable', 'string', 'max:100'],
            'manufacture_year' => ['nullable', 'integer', 'min:2000', 'max:2030'],
            'payload_capacity_tonnes' => ['required', 'numeric', 'min:1', 'max:60'],
            'fastag_id' => ['nullable', 'string', 'max:40'],
            'current_city' => ['nullable', 'string', 'max:100'],
        ]);

        $vehicle = Vehicle::create([
            'transporter_id' => $transporter->id,
            'vehicle_type_id' => $validated['vehicle_type_id'],
            'registration_number' => strtoupper(preg_replace('/\s+/', '', $validated['registration_number'])),
            'make_model' => $validated['make_model'] ?? null,
            'manufacture_year' => $validated['manufacture_year'] ?? null,
            'payload_capacity_tonnes' => $validated['payload_capacity_tonnes'],
            'fastag_id' => $validated['fastag_id'] ?? null,
            'current_city' => $validated['current_city'] ?? null,
            'status' => 'available',
            'verification_status' => 'pending',
        ]);

        $transporter->update(['fleet_size' => $transporter->vehicles()->count()]);

        return response()->json(['message' => 'Vehicle added to fleet.', 'data' => $vehicle->load('vehicleType')], 201);
    }

    public function uploadVehicleDocument(Request $request, Vehicle $vehicle, DocumentComplianceService $docs): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        if ($vehicle->transporter_id !== $transporter->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'document_type' => ['required', 'in:rc,insurance,fitness,national_permit,puc,tax_receipt'],
            'document_number' => ['required', 'string', 'max:80'],
            'expiry_date' => ['nullable', 'date'],
            'file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:10240'],
        ]);

        $disk = $docs->storageDisk();
        $path = $request->hasFile('file')
            ? $request->file('file')->store("documents/vehicles/{$vehicle->id}", $disk)
            : "documents/vehicles/{$vehicle->id}/{$validated['document_type']}.pdf";

        $doc = VehicleDocument::create([
            'vehicle_id' => $vehicle->id,
            'document_type' => $validated['document_type'],
            'document_number' => $validated['document_number'],
            'file_path' => $path,
            'storage_disk' => $disk,
            'expiry_date' => $validated['expiry_date'] ?? null,
            'verification_status' => 'pending',
        ]);

        return response()->json(['message' => 'Vehicle document uploaded for verification.', 'data' => $doc], 201);
    }

    public function drivers(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $drivers = Driver::with('documents')
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->get();

        return response()->json(['data' => $drivers]);
    }

    public function storeDriver(Request $request, OtpService $otp): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:140'],
            'phone' => ['required', 'string', 'min:10', 'max:20'],
            'license_number' => ['required', 'string', 'max:40', 'unique:drivers,license_number'],
            'license_expiry' => ['required', 'date'],
            'aadhaar_last4' => ['nullable', 'string', 'size:4'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:20'],
        ]);

        $phone = $otp->normalizePhone($validated['phone']);

        $driver = DB::transaction(function () use ($transporter, $validated, $phone) {
            $user = User::where('phone', $phone)->first();
            if (! $user) {
                $user = User::create([
                    'uuid' => (string) Str::uuid(),
                    'name' => $validated['full_name'],
                    'phone' => $phone,
                    'primary_role' => 'driver',
                    'status' => 'active',
                ]);
                $role = Role::where('slug', 'driver')->first();
                if ($role) {
                    $user->roles()->syncWithoutDetaching([$role->id]);
                }
            }

            return Driver::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'transporter_id' => $transporter->id,
                    'full_name' => $validated['full_name'],
                    'phone' => $phone,
                    'license_number' => strtoupper($validated['license_number']),
                    'license_expiry' => $validated['license_expiry'],
                    'aadhaar_last4' => $validated['aadhaar_last4'] ?? null,
                    'emergency_contact_phone' => $validated['emergency_contact_phone'] ?? null,
                    'availability_status' => 'available',
                    'kyc_status' => 'pending',
                ]
            );
        });

        return response()->json(['message' => 'Driver added to fleet.', 'data' => $driver], 201);
    }

    public function uploadDriverDocument(Request $request, Driver $driver, DocumentComplianceService $docs): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        if ($driver->transporter_id !== $transporter->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'document_type' => ['required', 'in:driving_license,aadhaar,pan,police_verification,medical_fitness'],
            'document_number' => ['required', 'string', 'max:80'],
            'expiry_date' => ['nullable', 'date'],
            'file' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:10240'],
        ]);

        $disk = $docs->storageDisk();
        $path = $request->hasFile('file')
            ? $request->file('file')->store("documents/drivers/{$driver->id}", $disk)
            : "documents/drivers/{$driver->id}/{$validated['document_type']}.pdf";

        $doc = DriverDocument::create([
            'driver_id' => $driver->id,
            'document_type' => $validated['document_type'],
            'document_number' => $validated['document_number'],
            'file_path' => $path,
            'storage_disk' => $disk,
            'expiry_date' => $validated['expiry_date'] ?? null,
            'verification_status' => 'pending',
        ]);

        return response()->json(['message' => 'Driver document uploaded.', 'data' => $doc], 201);
    }

    public function marketplaceLoads(Request $request): JsonResponse
    {
        $query = Load::with(['vehicleType', 'auction', 'customer.businessProfile'])
            ->whereIn('status', ['open', 'bidding']);

        if ($origin = $request->query('origin_city')) {
            $query->where('pickup_city', 'like', '%' . $origin . '%');
        }
        if ($dest = $request->query('drop_city')) {
            $query->where('drop_city', 'like', '%' . $dest . '%');
        }
        if ($vtype = $request->query('vehicle_type_id')) {
            $query->where('vehicle_type_id', $vtype);
        }
        if ($mode = $request->query('booking_mode')) {
            $query->where('booking_mode', $mode);
        }
        if ($request->boolean('part_load_only')) {
            $query->where('is_part_load', true);
        }
        if ($request->boolean('return_load_only')) {
            $query->where('is_return_load_eligible', true);
        }

        $loads = $query->latest('id')->paginate(20);

        $instantOpenBookings = Booking::with(['loadRecord.vehicleType', 'customer'])
            ->where('status', 'pending_transporter')
            ->whereNull('transporter_id')
            ->latest('id')
            ->get();

        return response()->json([
            'data' => $loads->items(),
            'meta' => [
                'current_page' => $loads->currentPage(),
                'last_page' => $loads->lastPage(),
                'total' => $loads->total(),
            ],
            'instant_bookings_available' => $instantOpenBookings,
        ]);
    }

    public function submitBid(SubmitBidRequest $request, Auction $auction, BiddingService $bidding): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();

        try {
            $bid = $bidding->submitOrUpdateBid($auction, $transporter, $request->validated());
        } catch (Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'message' => 'Quotation submitted successfully.',
            'data' => $bid->load(['auction', 'loadRecord', 'revisions']),
        ], 201);
    }

    public function myBids(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $bids = Bid::with(['loadRecord.vehicleType', 'auction', 'revisions'])
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->paginate(20);

        return response()->json($bids);
    }

    public function bookings(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        $bookings = Booking::with([
            'loadRecord.vehicleType',
            'customer.businessProfile',
            'activeAssignment.vehicle',
            'activeAssignment.driver',
            'commission',
            'proofOfDelivery',
        ])
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->paginate(20);

        return response()->json($bookings);
    }

    public function acceptInstantBooking(Request $request, Booking $booking, BiddingService $bidding, NotificationService $notifications): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();

        $updated = DB::transaction(function () use ($booking, $transporter, $bidding, $notifications) {
            $locked = Booking::with('loadRecord', 'customer.user')->lockForUpdate()->findOrFail($booking->id);
            if ($locked->transporter_id !== null || $locked->status !== 'pending_transporter') {
                abort(422, 'Instant booking has already been claimed.');
            }

            $locked->update([
                'transporter_id' => $transporter->id,
                'status' => 'confirmed',
                'confirmed_at' => now(),
            ]);

            if (! $locked->commission) {
                $bidding->createCommissionAndInvoice($locked, $transporter);
            }

            if ($locked->customer?->user_id) {
                $notifications->notify(
                    $locked->customer->user_id,
                    'booking',
                    'Transporter Accepted Your Instant Booking',
                    sprintf('%s accepted booking %s.', $transporter->company_name, $locked->booking_number),
                    ['booking_id' => $locked->id]
                );
            }

            event(new BookingStatusUpdatedEvent($locked->fresh(), 'confirmed'));

            return $locked->fresh(['loadRecord', 'commission']);
        });

        return response()->json(['message' => 'Booking accepted.', 'data' => $updated]);
    }

    public function assignTrip(AssignTripRequest $request, Booking $booking, NotificationService $notifications): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();
        if ($booking->transporter_id !== $transporter->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validated();
        $vehicle = Vehicle::where('id', $validated['vehicle_id'])->where('transporter_id', $transporter->id)->firstOrFail();
        $driver = Driver::where('id', $validated['driver_id'])->where('transporter_id', $transporter->id)->firstOrFail();

        $assignment = DB::transaction(function () use ($booking, $transporter, $vehicle, $driver, $request, $notifications) {
            $assignment = TripAssignment::create([
                'booking_id' => $booking->id,
                'transporter_id' => $transporter->id,
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'driver_acceptance_status' => 'pending',
                'current_stage' => 'assigned',
            ]);

            TripStatusHistory::create([
                'trip_assignment_id' => $assignment->id,
                'booking_id' => $booking->id,
                'from_stage' => null,
                'to_stage' => 'assigned',
                'changed_by_user_id' => $request->user()->id,
                'notes' => sprintf('Assigned vehicle %s & driver %s', $vehicle->registration_number, $driver->full_name),
                'recorded_at' => now(),
            ]);

            $booking->update(['status' => 'driver_assigned']);
            $vehicle->update(['status' => 'assigned']);

            $notifications->notify(
                $driver->user_id,
                'trip_assignment',
                'New Trip Assigned',
                sprintf('Trip %s: %s → %s (%s)', $booking->booking_number, $booking->loadRecord->pickup_city, $booking->loadRecord->drop_city, $vehicle->registration_number),
                ['trip_assignment_id' => $assignment->id, 'booking_id' => $booking->id]
            );

            event(new DriverAssignedEvent($assignment));
            event(new BookingStatusUpdatedEvent($booking->fresh(), 'driver_assigned'));

            return $assignment->load(['vehicle', 'driver', 'booking.loadRecord']);
        });

        return response()->json(['message' => 'Truck and driver assigned to trip.', 'data' => $assignment], 201);
    }

    public function earnings(Request $request): JsonResponse
    {
        $transporter = $request->user()->transporter()->firstOrFail();

        $commissions = Commission::with('booking.loadRecord')
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->get();

        $settlements = Settlement::with(['booking', 'payouts'])
            ->where('transporter_id', $transporter->id)
            ->latest('id')
            ->get();

        $payouts = Payout::where('transporter_id', $transporter->id)->latest('id')->get();

        return response()->json([
            'data' => [
                'summary' => [
                    'gross_freight' => round((float) $commissions->sum('gross_freight_amount'), 2),
                    'total_platform_commission' => round((float) $commissions->sum('commission_amount'), 2),
                    'net_earnings' => round((float) $commissions->sum('net_transporter_payable'), 2),
                    'settled_paid' => round((float) $payouts->where('status', 'completed')->sum('amount'), 2),
                    'pending_settlement' => round((float) $settlements->whereIn('status', ['pending_pod', 'eligible', 'approved'])->sum('net_amount'), 2),
                ],
                'commissions' => $commissions,
                'settlements' => $settlements,
                'payouts' => $payouts,
            ],
        ]);
    }
}
