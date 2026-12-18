<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payout extends Model
{
    protected $fillable = [
        'payout_reference',
        'settlement_id',
        'transporter_id',
        'amount',
        'mode',
        'utr_number',
        'status',
        'disbursed_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'float',
            'disbursed_at' => 'datetime',
        ];
    }

    public function settlement(): BelongsTo
    {
        return $this->belongsTo(Settlement::class);
    }

    public function transporter(): BelongsTo
    {
        return $this->belongsTo(Transporter::class);
    }
}
