<?php

namespace App\Events;

use App\Models\TripAssignment;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DriverAssignedEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public TripAssignment $assignment) {}

    public function broadcastOn(): array
    {
        $this->assignment->loadMissing('booking');

        $channels = [
            new PrivateChannel('drivers.' . $this->assignment->driver_id),
            new PrivateChannel('drivers.requests'),
            new PrivateChannel('bookings.' . $this->assignment->booking_id),
            new PrivateChannel('transporters.' . $this->assignment->transporter_id),
            new PrivateChannel('admin.live'),
        ];

        if ($this->assignment->booking?->customer_id) {
            $channels[] = new PrivateChannel('customers.' . $this->assignment->booking->customer_id);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'driver.assigned';
    }

    public function broadcastWith(): array
    {
        return [
            'trip_assignment_id' => $this->assignment->id,
            'booking_id' => $this->assignment->booking_id,
            'driver_id' => $this->assignment->driver_id,
            'vehicle_id' => $this->assignment->vehicle_id,
            'current_stage' => $this->assignment->current_stage,
        ];
    }
}
