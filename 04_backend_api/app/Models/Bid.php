<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Bid extends Model
{
    protected $fillable = [
        'auction_id',
        'load_id',
        'transporter_id',
        'vehicle_id',
        'amount',
        'transit_hours_estimate',
        'notes',
        'is_return_load_offer',
        'revision_count',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'is_return_load_offer' => 'boolean',
        ];
    }

    public function auction(): BelongsTo
    {
        return $this->belongsTo(Auction::class);
    }

    public function loadRecord(): BelongsTo
    {
        return $this->belongsTo(Load::class, 'load_id');
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function revisions(): HasMany
    {
        return $this->hasMany(BidRevision::class)->orderByDesc('revised_at');
    }
}
