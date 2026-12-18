<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'setting_key',
        'setting_value',
        'value_type',
        'description',
        'updated_by',
        'updated_at',
    ];

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $row = static::where('setting_key', $key)->first();
        if (! $row) {
            return $default;
        }

        return match ($row->value_type) {
            'number' => is_numeric($row->setting_value) ? (float) $row->setting_value : $default,
            'boolean' => filter_var($row->setting_value, FILTER_VALIDATE_BOOLEAN),
            'json' => json_decode((string) $row->setting_value, true) ?? $default,
            default => $row->setting_value ?? $default,
        };
    }
}
