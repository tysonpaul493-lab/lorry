<?php

namespace App\Events;

use App\Models\GpsLocation;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class GpsLocationUpdatedEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public GpsLocation $location, public int $bookingId) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('bookings.' . $this->bookingId),
            new PrivateChannel('admin.live'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'gps.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'booking_id' => $this->bookingId,
            'trip_assignment_id' => $this->location->trip_assignment_id,
            'latitude' => $this->location->latitude,
            'longitude' => $this->location->longitude,
            'speed_kmh' => $this->location->speed_kmh,
            'heading' => $this->location->heading,
            'recorded_at' => $this->location->recorded_at?->toIso8601String(),
        ];
    }
}
