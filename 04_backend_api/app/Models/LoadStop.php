<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoadStop extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'load_id',
        'stop_sequence',
        'stop_type',
        'city',
        'address',
        'lat',
        'lng',
        'contact_name',
        'contact_phone',
        'scheduled_window',
    ];

    protected function casts(): array
    {
        return [
            'lat' => 'float',
            'lng' => 'float',
            'scheduled_window' => 'datetime',
        ];
    }

    public function loadRecord(): BelongsTo
    {
        return $this->belongsTo(Load::class, 'load_id');
    }
}
