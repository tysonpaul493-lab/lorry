<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Dispute extends Model
{
    protected $fillable = [
        'dispute_number',
        'booking_id',
        'raised_by_user_id',
        'against_user_id',
        'dispute_type',
        'claimed_amount',
        'description',
        'status',
        'resolution_summary',
        'resolved_by',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'claimed_amount' => 'float',
            'resolved_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    public function raisedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'raised_by_user_id');
    }
}
