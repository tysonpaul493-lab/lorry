<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BidRevision extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'bid_id',
        'previous_amount',
        'new_amount',
        'reason',
        'revised_at',
    ];

    protected function casts(): array
    {
        return [
            'previous_amount' => 'float',
            'new_amount' => 'float',
            'revised_at' => 'datetime',
        ];
    }

    public function bid(): BelongsTo
    {
        return $this->belongsTo(Bid::class);
    }
}
