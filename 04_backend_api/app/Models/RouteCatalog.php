<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RouteCatalog extends Model
{
    protected $table = 'routes_catalog';

    protected $fillable = [
        'origin_city',
        'origin_state',
        'origin_lat',
        'origin_lng',
        'destination_city',
        'destination_state',
        'destination_lat',
        'destination_lng',
        'distance_km',
        'estimated_transit_hours',
        'is_popular',
        'demand_level',
        'historical_trips_count',
    ];

    protected function casts(): array
    {
        return [
            'origin_lat' => 'float',
            'origin_lng' => 'float',
            'destination_lat' => 'float',
            'destination_lng' => 'float',
            'distance_km' => 'float',
            'is_popular' => 'boolean',
        ];
    }
}
