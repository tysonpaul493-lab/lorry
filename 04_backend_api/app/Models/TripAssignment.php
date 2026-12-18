<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TripAssignment extends Model
{
    protected $fillable = [
        'booking_id',
        'transporter_id',
        'vehicle_id',
        'driver_id',
        'driver_acceptance_status',
        'rejection_reason',
        'current_stage',
        'accepted_at',
        'loading_confirmed_at',
        'dispatched_at',
        'delivered_at',
        'eta_minutes',
        'distance_remaining_km',
    ];

    protected function casts(): array
    {
        return [
            'accepted_at' => 'datetime',
            'loading_confirmed_at' => 'datetime',
            'dispatched_at' => 'datetime',
            'delivered_at' => 'datetime',
            'distance_remaining_km' => 'float',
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

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(TripStatusHistory::class)->orderBy('recorded_at');
    }

    public function trackingSessions(): HasMany
    {
        return $this->hasMany(TrackingSession::class);
    }

    public function gpsLocations(): HasMany
    {
        return $this->hasMany(GpsLocation::class)->orderBy('recorded_at');
    }

    public function latestGpsLocation(): HasOne
    {
        return $this->hasOne(GpsLocation::class)->latestOfMany('recorded_at');
    }
}
