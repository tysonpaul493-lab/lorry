<?php

namespace App\Events;

use App\Models\Booking;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class BookingStatusUpdatedEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Booking $booking, public string $stage) {}

    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('bookings.' . $this->booking->id),
            new PrivateChannel('customers.' . $this->booking->customer_id),
            new PrivateChannel('drivers.requests'),
            new PrivateChannel('admin.live'),
        ];

        if ($this->booking->transporter_id) {
            $channels[] = new PrivateChannel('transporters.' . $this->booking->transporter_id);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'booking.status_updated';
    }

    public function broadcastWith(): array
    {
        return [
            'booking_id' => $this->booking->id,
            'booking_number' => $this->booking->booking_number,
            'status' => $this->booking->status,
            'stage' => $this->stage,
            'payment_status' => $this->booking->payment_status,
            'transporter_id' => $this->booking->transporter_id,
        ];
    }
}
