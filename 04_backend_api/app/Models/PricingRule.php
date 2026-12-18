<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PricingRule extends Model
{
    protected $fillable = [
        'vehicle_type_id',
        'origin_city',
        'destination_city',
        'base_rate',
        'per_km_rate',
        'market_min_multiplier',
        'market_max_multiplier',
        'fuel_surcharge_percent',
        'return_load_discount_percent',
        'part_load_multiplier',
        'gst_percent',
        'is_active',
        'effective_from',
    ];

    protected function casts(): array
    {
        return [
            'base_rate' => 'float',
            'per_km_rate' => 'float',
            'market_min_multiplier' => 'float',
            'market_max_multiplier' => 'float',
            'fuel_surcharge_percent' => 'float',
            'return_load_discount_percent' => 'float',
            'part_load_multiplier' => 'float',
            'gst_percent' => 'float',
            'is_active' => 'boolean',
            'effective_from' => 'date',
        ];
    }

    public function vehicleType(): BelongsTo
    {
        return $this->belongsTo(VehicleType::class);
    }
}
