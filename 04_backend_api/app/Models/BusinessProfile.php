<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BusinessProfile extends Model
{
    protected $fillable = [
        'user_id',
        'legal_name',
        'trade_name',
        'gstin',
        'pan',
        'cin',
        'business_type',
        'address_line1',
        'city',
        'state',
        'pincode',
        'gst_verification_status',
        'gst_verified_at',
        'rejection_reason',
    ];

    protected function casts(): array
    {
        return ['gst_verified_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
