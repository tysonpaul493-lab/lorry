<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrackingSession extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'trip_assignment_id',
        'driver_id',
        'mode',
        'status',
        'started_at',
        'ended_at',
        'last_ping_at',
        'total_points',
        'distance_covered_km',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'last_ping_at' => 'datetime',
            'distance_covered_km' => 'float',
        ];
    }

    public function tripAssignment(): BelongsTo
    {
        return $this->belongsTo(TripAssignment::class);
    }
}
