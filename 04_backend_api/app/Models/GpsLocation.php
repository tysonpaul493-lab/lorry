<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GpsLocation extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'tracking_session_id',
        'trip_assignment_id',
        'driver_id',
        'vehicle_id',
        'latitude',
        'longitude',
        'speed_kmh',
        'heading',
        'accuracy_meters',
        'altitude_meters',
        'battery_percent',
        'is_background',
        'recorded_at',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'speed_kmh' => 'float',
            'heading' => 'float',
            'accuracy_meters' => 'float',
            'altitude_meters' => 'float',
            'is_background' => 'boolean',
            'recorded_at' => 'datetime',
        ];
    }

    public function tripAssignment(): BelongsTo
    {
        return $this->belongsTo(TripAssignment::class);
    }
}
