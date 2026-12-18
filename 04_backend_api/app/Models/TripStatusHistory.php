<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TripStatusHistory extends Model
{
    public $timestamps = false;

    protected $table = 'trip_status_history';

    protected $fillable = [
        'trip_assignment_id',
        'booking_id',
        'from_stage',
        'to_stage',
        'changed_by_user_id',
        'notes',
        'lat',
        'lng',
        'recorded_at',
    ];

    protected function casts(): array
    {
        return [
            'lat' => 'float',
            'lng' => 'float',
            'recorded_at' => 'datetime',
        ];
    }

    public function tripAssignment(): BelongsTo
    {
        return $this->belongsTo(TripAssignment::class);
    }
}
