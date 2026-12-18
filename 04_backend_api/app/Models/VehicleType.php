<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VehicleType extends Model
{
    protected $fillable = [
        'code',
        'name',
        'category',
        'length_ft',
        'width_ft',
        'height_ft',
        'payload_min_tonnes',
        'payload_max_tonnes',
        'tyre_count',
        'base_rate_per_km',
        'minimum_charge',
        'suitable_goods',
        'image_key',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'length_ft' => 'float',
            'width_ft' => 'float',
            'height_ft' => 'float',
            'payload_min_tonnes' => 'float',
            'payload_max_tonnes' => 'float',
            'base_rate_per_km' => 'float',
            'minimum_charge' => 'float',
            'suitable_goods' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

    public function pricingRules(): HasMany
    {
        return $this->hasMany(PricingRule::class);
    }
}
