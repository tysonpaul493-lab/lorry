<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShipmentDocument extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'booking_id',
        'document_type',
        'title',
        'file_path',
        'storage_disk',
        'uploaded_by',
        'created_at',
    ];

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}
