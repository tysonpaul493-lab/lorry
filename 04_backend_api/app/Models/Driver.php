<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Driver extends Model
{
    protected $fillable = [
        'user_id',
        'transporter_id',
        'full_name',
        'phone',
        'license_number',
        'license_expiry',
        'aadhaar_last4',
        'emergency_contact_name',
        'emergency_contact_phone',
        'availability_status',
        'kyc_status',
        'rating_avg',
        'current_lat',
        'current_lng',
        'last_location_at',
    ];

    protected function casts(): array
    {
        return [
            'license_expiry' => 'date',
            'rating_avg' => 'float',
            'current_lat' => 'float',
            'current_lng' => 'float',
            'last_location_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(DriverDocument::class);
    }

    public function tripAssignments(): HasMany
    {
        return $this->hasMany(TripAssignment::class);
    }
}
