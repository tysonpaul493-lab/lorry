<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProofOfDelivery extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'booking_id',
        'trip_assignment_id',
        'driver_id',
        'receiver_name',
        'receiver_phone',
        'pod_photo_path',
        'signature_path',
        'storage_disk',
        'delivered_lat',
        'delivered_lng',
        'damage_reported',
        'remarks',
        'verification_status',
        'verified_by',
        'verified_at',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'delivered_lat' => 'float',
            'delivered_lng' => 'float',
            'damage_reported' => 'boolean',
            'verified_at' => 'datetime',
            'submitted_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function tripAssignment(): BelongsTo
    {
        return $this->belongsTo(TripAssignment::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }
}
