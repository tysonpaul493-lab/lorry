<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Booking extends Model
{
    protected $fillable = [
        'booking_number',
        'load_id',
        'customer_id',
        'transporter_id',
        'winning_bid_id',
        'booking_type',
        'base_freight_amount',
        'gst_amount',
        'total_amount',
        'advance_percentage',
        'advance_amount',
        'balance_amount',
        'paid_amount',
        'payment_status',
        'status',
        'confirmed_at',
        'completed_at',
        'cancellation_reason',
    ];

    protected function casts(): array
    {
        return [
            'base_freight_amount' => 'float',
            'gst_amount' => 'float',
            'total_amount' => 'float',
            'advance_amount' => 'float',
            'balance_amount' => 'float',
            'paid_amount' => 'float',
            'confirmed_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function loadRecord(): BelongsTo
    {
        return $this->belongsTo(Load::class, 'load_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }

    public function winningBid(): BelongsTo
    {
        return $this->belongsTo(Bid::class, 'winning_bid_id');
    }

    public function tripAssignments(): HasMany
    {
        return $this->hasMany(TripAssignment::class);
    }

    public function activeAssignment(): HasOne
    {
        return $this->hasOne(TripAssignment::class)->latestOfMany();
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function commission(): HasOne
    {
        return $this->hasOne(Commission::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function lorryReceipt(): HasOne
    {
        return $this->hasOne(LorryReceipt::class);
    }

    public function ewayBills(): HasMany
    {
        return $this->hasMany(EwaybillRecord::class);
    }

    public function proofOfDelivery(): HasOne
    {
        return $this->hasOne(ProofOfDelivery::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ShipmentDocument::class);
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }
}
