<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CmsContent extends Model
{
    protected $fillable = [
        'section_key',
        'slug',
        'title',
        'subtitle',
        'body',
        'metadata',
        'sort_order',
        'is_published',
    ];

    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'is_published' => 'boolean',
        ];
    }
}
