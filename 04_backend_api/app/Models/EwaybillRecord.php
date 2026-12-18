<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EwaybillRecord extends Model
{
    protected $fillable = [
        'booking_id',
        'eway_bill_number',
        'generated_by_gstin',
        'part_b_vehicle_number',
        'invoice_value',
        'valid_from',
        'valid_until',
        'status',
        'raw_payload',
    ];

    protected function casts(): array
    {
        return [
            'invoice_value' => 'float',
            'valid_from' => 'datetime',
            'valid_until' => 'datetime',
            'raw_payload' => 'array',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
