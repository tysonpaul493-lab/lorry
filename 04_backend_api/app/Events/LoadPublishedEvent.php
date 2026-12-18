<?php

namespace App\Events;

use App\Models\Load;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class LoadPublishedEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Load $load) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('marketplace.loads'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'load.published';
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->load->id,
            'load_number' => $this->load->load_number,
            'pickup_city' => $this->load->pickup_city,
            'drop_city' => $this->load->drop_city,
            'booking_mode' => $this->load->booking_mode,
            'estimated_price' => $this->load->estimated_price,
            'is_part_load' => $this->load->is_part_load,
        ];
    }
}
