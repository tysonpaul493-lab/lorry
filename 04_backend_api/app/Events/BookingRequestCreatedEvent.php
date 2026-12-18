<?php

namespace App\Events;

use App\Models\Booking;
use App\Models\Load;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class BookingRequestCreatedEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public Load $load,
        public ?Booking $booking = null,
    ) {}

    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('drivers.requests'),
            new PrivateChannel('marketplace.loads'),
            new PrivateChannel('admin.live'),
            new PrivateChannel('customers.' . $this->load->customer_id),
        ];

        if ($this->booking?->transporter_id) {
            $channels[] = new PrivateChannel('transporters.' . $this->booking->transporter_id);
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'booking.request_created';
    }

    public function broadcastWith(): array
    {
        return [
            'load_id' => $this->load->id,
            'load_number' => $this->load->load_number,
            'booking_id' => $this->booking?->id,
            'booking_number' => $this->booking?->booking_number,
            'booking_mode' => $this->load->booking_mode,
            'pickup_city' => $this->load->pickup_city,
            'drop_city' => $this->load->drop_city,
            'estimated_price' => $this->booking?->base_freight_amount ?? $this->load->estimated_price,
            'status' => $this->booking?->status ?? $this->load->status,
        ];
    }
}
