<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Commission extends Model
{
    protected $fillable = [
        'booking_id',
        'transporter_id',
        'gross_freight_amount',
        'commission_rate_percent',
        'commission_amount',
        'gst_on_commission',
        'tds_deducted',
        'net_transporter_payable',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'gross_freight_amount' => 'float',
            'commission_rate_percent' => 'float',
            'commission_amount' => 'float',
            'gst_on_commission' => 'float',
            'tds_deducted' => 'float',
            'net_transporter_payable' => 'float',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }
}
