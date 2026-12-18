<?php

namespace App\Http\Controllers\Api\V1\Driver;

use App\Events\AdminAlertEvent;
use App\Events\BookingStatusUpdatedEvent;
use App\Events\DriverAssignedEvent;
use App\Events\GpsLocationUpdatedEvent;
use App\Http\Controllers\Controller;
use App\Http\Requests\GpsPingRequest;
use App\Models\Booking;
use App\Models\Driver;
use App\Models\GpsLocation;
use App\Models\Load;
use App\Models\Notification;
use App\Models\SupportTicket;
use App\Models\TrackingSession;
use App\Models\TripAssignment;
use App\Models\TripStatusHistory;
use App\Models\Vehicle;
use App\Services\BiddingService;
use App\Services\DocumentComplianceService;
use App\Services\GeospatialService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DriverController extends Controller
{
    public function profile(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->with(['transporter', 'documents'])->firstOrFail();

        return response()->json(['data' => $driver]);
    }

    public function assignments(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $assignments = TripAssignment::with([
            'booking.loadRecord.vehicleType',
            'booking.customer',
            'booking.lorryReceipt',
            'booking.proofOfDelivery',
            'vehicle',
            'statusHistory',
            'latestGpsLocation',
        ])
            ->where('driver_id', $driver->id)
            ->latest('id')
            ->get();

        return response()->json(['data' => $assignments]);
    }

    public function requests(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();

        $assignedTrips = TripAssignment::with([
            'booking.loadRecord.vehicleType',
            'booking.customer',
            'booking.lorryReceipt',
            'booking.proofOfDelivery',
            'vehicle',
            'statusHistory',
            'latestGpsLocation',
        ])
            ->where('driver_id', $driver->id)
            ->latest('id')
            ->get();

        $incomingBookings = Booking::with(['loadRecord.vehicleType', 'customer', 'transporter'])
            ->whereDoesntHave('tripAssignments', fn ($q) => $q->where('current_stage', '!=', 'cancelled'))
            ->where(function ($q) use ($driver) {
                $q->where('status', 'pending_transporter');
                if ($driver->transporter_id) {
                    $q->orWhere(function ($fleet) use ($driver) {
                        $fleet->where('transporter_id', $driver->transporter_id)
                            ->where('status', 'confirmed');
                    });
                }
            })
            ->latest('id')
            ->limit(25)
            ->get();

        $openLoads = Load::with(['vehicleType', 'customer', 'auction'])
            ->whereIn('status', ['open', 'bidding'])
            ->latest('id')
            ->limit(25)
            ->get();

        $recentUpdates = Notification::where('user_id', $request->user()->id)
            ->latest('id')
            ->limit(20)
            ->get();

        return response()->json([
            'data' => [
                'assigned_trips' => $assignedTrips,
                'incoming_booking_requests' => $incomingBookings,
                'open_load_requests' => $openLoads,
                'recent_updates' => $recentUpdates,
            ],
        ]);
    }

    public function claimBookingRequest(
        Request $request,
        Booking $booking,
        BiddingService $bidding,
        NotificationService $notifications,
    ): JsonResponse {
        $driver = $request->user()->driver()->with('transporter')->firstOrFail();

        $assignment = DB::transaction(function () use ($driver, $booking, $bidding, $notifications, $request) {
            $locked = Booking::with(['loadRecord', 'customer.user', 'transporter.user'])
                ->lockForUpdate()
                ->findOrFail($booking->id);

            if ($locked->tripAssignments()->where('current_stage', '!=', 'cancelled')->exists()) {
                abort(422, 'This booking already has an assigned driver.');
            }

            if ($locked->transporter_id !== null && $locked->transporter_id !== $driver->transporter_id) {
                abort(403, 'This booking is assigned to a different transporter fleet.');
            }

            $transporterId = $locked->transporter_id ?? $driver->transporter_id;
            if (! $transporterId) {
                abort(422, 'Driver must be linked to a verified transporter fleet before claiming bookings.');
            }

            $vehicle = Vehicle::where('transporter_id', $transporterId)
                ->where('status', 'available')
                ->orderByRaw('CASE WHEN vehicle_type_id = ? THEN 0 ELSE 1 END', [$locked->loadRecord->vehicle_type_id])
                ->first();

            if (! $vehicle) {
                abort(422, 'No available vehicle in your fleet to assign to this booking.');
            }

            $locked->update([
                'transporter_id' => $transporterId,
                'status' => 'driver_assigned',
                'confirmed_at' => $locked->confirmed_at ?? now(),
            ]);

            if (! $locked->commission) {
                $bidding->createCommissionAndInvoice($locked, $driver->transporter);
            }

            $assignment = TripAssignment::create([
                'booking_id' => $locked->id,
                'transporter_id' => $transporterId,
                'vehicle_id' => $vehicle->id,
                'driver_id' => $driver->id,
                'driver_acceptance_status' => 'accepted',
                'current_stage' => 'en_route_pickup',
                'accepted_at' => now(),
            ]);

            TripStatusHistory::create([
                'trip_assignment_id' => $assignment->id,
                'booking_id' => $locked->id,
                'from_stage' => 'assigned',
                'to_stage' => 'en_route_pickup',
                'changed_by_user_id' => $request->user()->id,
                'notes' => sprintf('Driver %s claimed booking request with truck %s', $driver->full_name, $vehicle->registration_number),
                'recorded_at' => now(),
            ]);

            $driver->update(['availability_status' => 'on_trip']);
            $vehicle->update(['status' => 'assigned']);

            if ($locked->customer?->user_id) {
                $notifications->notify(
                    $locked->customer->user_id,
                    'driver_assigned',
                    'Driver Accepted Your Booking',
                    sprintf('%s (%s) accepted %s and is en route to pickup.', $driver->full_name, $vehicle->registration_number, $locked->booking_number),
                    ['booking_id' => $locked->id, 'trip_assignment_id' => $assignment->id]
                );
            }

            if ($driver->transporter?->user_id) {
                $notifications->notify(
                    $driver->transporter->user_id,
                    'driver_assigned',
                    'Fleet Driver Claimed Booking',
                    sprintf('%s claimed %s using %s.', $driver->full_name, $locked->booking_number, $vehicle->registration_number),
                    ['booking_id' => $locked->id, 'trip_assignment_id' => $assignment->id]
                );
            }

            event(new DriverAssignedEvent($assignment));
            event(new BookingStatusUpdatedEvent($locked->fresh(), 'en_route_pickup'));

            return $assignment->load(['booking.loadRecord.vehicleType', 'booking.customer', 'vehicle', 'statusHistory']);
        });

        return response()->json([
            'message' => 'Booking request accepted and trip started.',
            'data' => $assignment,
        ], 201);
    }

    public function showAssignment(Request $request, TripAssignment $assignment): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $assignment->load([
            'booking.loadRecord.vehicleType',
            'booking.loadRecord.stops',
            'booking.customer.businessProfile',
            'booking.lorryReceipt',
            'booking.proofOfDelivery',
            'vehicle',
            'statusHistory',
            'latestGpsLocation',
        ]);

        return response()->json(['data' => $assignment]);
    }

    public function accept(Request $request, TripAssignment $assignment, NotificationService $notifications): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $assignment->update([
            'driver_acceptance_status' => 'accepted',
            'accepted_at' => now(),
            'current_stage' => 'en_route_pickup',
        ]);

        $driver->update(['availability_status' => 'on_trip']);

        TripStatusHistory::create([
            'trip_assignment_id' => $assignment->id,
            'booking_id' => $assignment->booking_id,
            'from_stage' => 'assigned',
            'to_stage' => 'en_route_pickup',
            'changed_by_user_id' => $request->user()->id,
            'notes' => 'Driver accepted assignment and is en route to pickup',
            'recorded_at' => now(),
        ]);

        $assignment->loadMissing('booking.customer.user');
        if ($assignment->booking?->customer?->user_id) {
            $notifications->notify(
                $assignment->booking->customer->user_id,
                'trip_status',
                'Driver En Route to Pickup',
                sprintf('Driver %s accepted trip %s.', $driver->full_name, $assignment->booking->booking_number),
                ['booking_id' => $assignment->booking_id]
            );
        }

        event(new BookingStatusUpdatedEvent($assignment->booking, 'en_route_pickup'));

        return response()->json(['message' => 'Trip accepted.', 'data' => $assignment->fresh('booking.loadRecord')]);
    }

    public function reject(Request $request, TripAssignment $assignment): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate(['reason' => ['required', 'string', 'max:255']]);

        $assignment->update([
            'driver_acceptance_status' => 'rejected',
            'rejection_reason' => $validated['reason'],
            'current_stage' => 'cancelled',
        ]);

        $assignment->vehicle?->update(['status' => 'available']);

        return response()->json(['message' => 'Trip rejected.', 'data' => $assignment]);
    }

    public function updateStatus(
        Request $request,
        TripAssignment $assignment,
        DocumentComplianceService $docs,
        NotificationService $notifications,
    ): JsonResponse {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'stage' => ['required', 'in:en_route_pickup,arrived_pickup,loading_confirmed,in_transit,arrived_drop'],
            'notes' => ['nullable', 'string', 'max:300'],
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
        ]);

        $previousStage = $assignment->current_stage;
        $newStage = $validated['stage'];

        $lr = null;
        DB::transaction(function () use ($assignment, $previousStage, $newStage, $validated, $request, $docs, &$lr) {
            $updates = ['current_stage' => $newStage];
            $bookingStatus = $assignment->booking->status;

            if ($newStage === 'loading_confirmed') {
                $updates['loading_confirmed_at'] = now();
                $bookingStatus = 'loading';
                $lr = $docs->generateLorryReceiptForBooking($assignment->booking, $assignment, $request->user()->id);
            } elseif ($newStage === 'in_transit') {
                $updates['dispatched_at'] = now();
                $bookingStatus = 'in_transit';
                $assignment->vehicle?->update(['status' => 'in_transit']);
            }

            $assignment->update($updates);
            $assignment->booking->update(['status' => $bookingStatus]);

            TripStatusHistory::create([
                'trip_assignment_id' => $assignment->id,
                'booking_id' => $assignment->booking_id,
                'from_stage' => $previousStage,
                'to_stage' => $newStage,
                'changed_by_user_id' => $request->user()->id,
                'notes' => $validated['notes'] ?? null,
                'lat' => $validated['lat'] ?? null,
                'lng' => $validated['lng'] ?? null,
                'recorded_at' => now(),
            ]);
        });

        $assignment->loadMissing('booking.customer.user');
        if ($assignment->booking?->customer?->user_id) {
            $notifications->notify(
                $assignment->booking->customer->user_id,
                'trip_status',
                'Shipment Milestone Updated: ' . str_replace('_', ' ', ucfirst($newStage)),
                sprintf('Booking %s moved to %s.', $assignment->booking->booking_number, str_replace('_', ' ', $newStage)),
                ['booking_id' => $assignment->booking_id, 'stage' => $newStage]
            );
        }

        event(new BookingStatusUpdatedEvent($assignment->booking->fresh(), $newStage));

        return response()->json([
            'message' => 'Shipment status updated.',
            'data' => [
                'assignment' => $assignment->fresh(['booking', 'statusHistory']),
                'lorry_receipt' => $lr,
            ],
        ]);
    }

    public function startTracking(Request $request, TripAssignment $assignment): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'mode' => ['sometimes', 'in:foreground,background'],
        ]);

        $session = TrackingSession::create([
            'trip_assignment_id' => $assignment->id,
            'driver_id' => $driver->id,
            'mode' => $validated['mode'] ?? 'foreground',
            'status' => 'active',
            'started_at' => now(),
        ]);

        return response()->json(['message' => 'GPS tracking session started.', 'data' => $session], 201);
    }

    public function ingestGps(GpsPingRequest $request, TripAssignment $assignment, GeospatialService $geospatial): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $data = $request->validated();
        $session = TrackingSession::where('trip_assignment_id', $assignment->id)
            ->where('driver_id', $driver->id)
            ->where('status', 'active')
            ->latest('id')
            ->first();

        if (! $session) {
            $session = TrackingSession::create([
                'trip_assignment_id' => $assignment->id,
                'driver_id' => $driver->id,
                'mode' => ($data['is_background'] ?? false) ? 'background' : 'foreground',
                'status' => 'active',
                'started_at' => now(),
            ]);
        }

        $location = GpsLocation::create([
            'tracking_session_id' => $session->id,
            'trip_assignment_id' => $assignment->id,
            'driver_id' => $driver->id,
            'vehicle_id' => $assignment->vehicle_id,
            'latitude' => $data['latitude'],
            'longitude' => $data['longitude'],
            'speed_kmh' => $data['speed_kmh'] ?? null,
            'heading' => $data['heading'] ?? null,
            'accuracy_meters' => $data['accuracy_meters'] ?? null,
            'altitude_meters' => $data['altitude_meters'] ?? null,
            'battery_percent' => $data['battery_percent'] ?? null,
            'is_background' => (bool) ($data['is_background'] ?? false),
            'recorded_at' => $data['recorded_at'] ?? now(),
            'created_at' => now(),
        ]);

        $driver->update([
            'current_lat' => $data['latitude'],
            'current_lng' => $data['longitude'],
            'last_location_at' => now(),
        ]);

        $assignment->vehicle?->update([
            'current_lat' => $data['latitude'],
            'current_lng' => $data['longitude'],
        ]);

        $load = $assignment->booking->loadRecord;
        if ($load) {
            $remainingKm = round($geospatial->haversineKm(
                (float) $data['latitude'],
                (float) $data['longitude'],
                (float) $load->drop_lat,
                (float) $load->drop_lng
            ) * 1.24, 1);

            $assignment->update([
                'distance_remaining_km' => $remainingKm,
                'eta_minutes' => max(5, (int) round(($remainingKm / 42) * 60)),
            ]);
        }

        $session->increment('total_points');
        $session->update(['last_ping_at' => now()]);

        event(new GpsLocationUpdatedEvent($location, $assignment->booking_id));

        return response()->json([
            'message' => 'GPS coordinate ingested.',
            'data' => [
                'location_id' => $location->id,
                'distance_remaining_km' => $assignment->distance_remaining_km,
                'eta_minutes' => $assignment->eta_minutes,
            ],
        ], 201);
    }

    public function stopTracking(Request $request, TripAssignment $assignment): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        TrackingSession::where('trip_assignment_id', $assignment->id)
            ->where('driver_id', $driver->id)
            ->where('status', 'active')
            ->update(['status' => 'completed', 'ended_at' => now()]);

        return response()->json(['message' => 'Tracking session completed.']);
    }

    public function submitPod(
        Request $request,
        TripAssignment $assignment,
        DocumentComplianceService $docs,
        NotificationService $notifications,
    ): JsonResponse {
        $driver = $request->user()->driver()->firstOrFail();
        if ($assignment->driver_id !== $driver->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'receiver_name' => ['required', 'string', 'max:140'],
            'receiver_phone' => ['required', 'string', 'max:20'],
            'delivered_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'delivered_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'damage_reported' => ['sometimes', 'boolean'],
            'remarks' => ['nullable', 'string', 'max:500'],
            'pod_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:10240'],
            'signature_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png', 'max:5120'],
            'signature_base64' => ['nullable', 'string'],
        ]);

        $pod = $docs->submitPod(
            $assignment,
            $validated,
            $request->file('pod_photo'),
            $request->file('signature_file'),
            $request->user()->id
        );

        $driver->update(['availability_status' => 'available']);
        $assignment->vehicle?->update(['status' => 'available']);
        TrackingSession::where('trip_assignment_id', $assignment->id)->where('status', 'active')->update(['status' => 'completed', 'ended_at' => now()]);

        $assignment->loadMissing('booking.customer.user', 'booking.transporter.user');
        if ($assignment->booking?->customer?->user_id) {
            $notifications->notify(
                $assignment->booking->customer->user_id,
                'pod_submitted',
                'Shipment Delivered — e-POD Uploaded',
                sprintf('Booking %s delivered to %s.', $assignment->booking->booking_number, $pod->receiver_name),
                ['booking_id' => $assignment->booking_id]
            );
        }

        event(new BookingStatusUpdatedEvent($assignment->booking->fresh(), 'delivered'));

        return response()->json([
            'message' => 'Proof of delivery captured and trip completed.',
            'data' => $pod,
        ], 201);
    }

    public function emergencySos(Request $request): JsonResponse
    {
        $driver = $request->user()->driver()->firstOrFail();
        $validated = $request->validate([
            'booking_id' => ['nullable', 'integer', 'exists:bookings,id'],
            'latitude' => ['nullable', 'numeric'],
            'longitude' => ['nullable', 'numeric'],
            'message' => ['required', 'string', 'max:500'],
        ]);

        $ticket = SupportTicket::create([
            'ticket_number' => 'SOS-' . now()->format('ymd') . '-' . strtoupper(Str::random(5)),
            'user_id' => $request->user()->id,
            'booking_id' => $validated['booking_id'] ?? null,
            'category' => 'sos_emergency',
            'priority' => 'critical',
            'subject' => 'DRIVER SOS EMERGENCY — ' . $driver->full_name,
            'description' => sprintf('%s | Lat: %s, Lng: %s', $validated['message'], $validated['latitude'] ?? 'N/A', $validated['longitude'] ?? 'N/A'),
            'status' => 'open',
        ]);

        event(new AdminAlertEvent(
            'sos_emergency',
            'Driver Emergency SOS Alert: ' . $driver->full_name,
            'critical',
            ['ticket_id' => $ticket->id, 'driver_id' => $driver->id, 'phone' => $driver->phone]
        ));

        return response()->json(['message' => 'Emergency SOS alert dispatched to control tower.', 'data' => $ticket], 201);
    }

    public function notifications(Request $request): JsonResponse
    {
        $items = Notification::where('user_id', $request->user()->id)->latest('id')->limit(40)->get();

        return response()->json(['data' => $items]);
    }
}
