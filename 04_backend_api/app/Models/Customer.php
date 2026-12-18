<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model
{
    protected $fillable = [
        'user_id',
        'business_profile_id',
        'company_name',
        'credit_limit',
        'payment_terms',
        'total_bookings',
        'rating_avg',
        'kyc_status',
    ];

    protected function casts(): array
    {
        return [
            'credit_limit' => 'float',
            'rating_avg' => 'float',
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

    public function loads(): HasMany
    {
        return $this->hasMany(Load::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }
}
