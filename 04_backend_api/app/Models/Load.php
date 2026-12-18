<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Load extends Model
{
    protected $fillable = [
        'load_number',
        'customer_id',
        'vehicle_type_id',
        'booking_mode',
        'pickup_city',
        'pickup_state',
        'pickup_address',
        'pickup_lat',
        'pickup_lng',
        'drop_city',
        'drop_state',
        'drop_address',
        'drop_lat',
        'drop_lng',
        'distance_km',
        'cargo_type',
        'cargo_weight_tonnes',
        'cargo_value',
        'is_part_load',
        'is_return_load_eligible',
        'bulk_lot_code',
        'pickup_scheduled_at',
        'estimated_price',
        'target_budget',
        'special_instructions',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'pickup_lat' => 'float',
            'pickup_lng' => 'float',
            'drop_lat' => 'float',
            'drop_lng' => 'float',
            'distance_km' => 'float',
            'cargo_weight_tonnes' => 'float',
            'cargo_value' => 'float',
            'estimated_price' => 'float',
            'target_budget' => 'float',
            'is_part_load' => 'boolean',
            'is_return_load_eligible' => 'boolean',
            'pickup_scheduled_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function vehicleType(): BelongsTo
    {
        return $this->belongsTo(VehicleType::class);
    }

    public function stops(): HasMany
    {
        return $this->hasMany(LoadStop::class)->orderBy('stop_sequence');
    }

    public function items(): HasMany
    {
        return $this->hasMany(LoadItem::class);
    }

    public function auction(): HasOne
    {
        return $this->hasOne(Auction::class);
    }

    public function booking(): HasOne
    {
        return $this->hasOne(Booking::class);
    }
}
