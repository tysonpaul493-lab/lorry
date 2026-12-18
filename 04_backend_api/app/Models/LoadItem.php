<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoadItem extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'load_id',
        'item_name',
        'hsn_code',
        'packaging_type',
        'quantity',
        'weight_kg',
        'volume_cft',
        'is_fragile',
        'is_hazmat',
    ];

    protected function casts(): array
    {
        return [
            'weight_kg' => 'float',
            'volume_cft' => 'float',
            'is_fragile' => 'boolean',
            'is_hazmat' => 'boolean',
        ];
    }

    public function loadRecord(): BelongsTo
    {
        return $this->belongsTo(Load::class, 'load_id');
    }
}
