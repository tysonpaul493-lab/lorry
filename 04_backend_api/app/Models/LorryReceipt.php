<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LorryReceipt extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'lr_number',
        'booking_id',
        'consignor_name',
        'consignor_gstin',
        'consignee_name',
        'consignee_gstin',
        'vehicle_registration',
        'origin_city',
        'destination_city',
        'cargo_description',
        'weight_tonnes',
        'freight_charge',
        'payment_basis',
        'issued_at',
        'pdf_path',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'weight_tonnes' => 'float',
            'freight_charge' => 'float',
            'issued_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
