<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Transporter extends Model
{
    protected $fillable = [
        'user_id',
        'business_profile_id',
        'company_name',
        'fleet_size',
        'operating_states',
        'preferred_lanes',
        'bank_account_name',
        'bank_account_number',
        'bank_ifsc',
        'upi_id',
        'commission_rate_override',
        'rating_avg',
        'total_completed_trips',
        'verification_status',
        'verified_at',
    ];

    protected function casts(): array
    {
        return [
            'operating_states' => 'array',
            'preferred_lanes' => 'array',
            'commission_rate_override' => 'float',
            'rating_avg' => 'float',
            'verified_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function businessProfile(): BelongsTo
    {
        return $this->belongsTo(BusinessProfile::class);
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function drivers(): HasMany
    {
        return $this->hasMany(Driver::class);
    }

    public function bids(): HasMany
    {
        return $this->hasMany(Bid::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function settlements(): HasMany
    {
        return $this->hasMany(Settlement::class);
    }
}
