<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{
    protected $fillable = [
        'transporter_id',
        'vehicle_type_id',
        'registration_number',
        'make_model',
        'manufacture_year',
        'chassis_number',
        'payload_capacity_tonnes',
        'gps_device_imei',
        'fastag_id',
        'current_city',
        'current_lat',
        'current_lng',
        'status',
        'verification_status',
    ];

    protected function casts(): array
    {
        return [
            'payload_capacity_tonnes' => 'float',
            'current_lat' => 'float',
            'current_lng' => 'float',
        ];
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }

    public function vehicleType(): BelongsTo
    {
        return $this->belongsTo(VehicleType::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(VehicleDocument::class);
    }

    public function tripAssignments(): HasMany
    {
        return $this->hasMany(TripAssignment::class);
    }
}
