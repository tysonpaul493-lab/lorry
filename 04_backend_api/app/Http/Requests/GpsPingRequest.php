<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class GpsPingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole('driver') ?? false;
    }

    public function rules(): array
    {
        return [
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'speed_kmh' => ['nullable', 'numeric', 'min:0', 'max:180'],
            'heading' => ['nullable', 'numeric', 'min:0', 'max:360'],
            'accuracy_meters' => ['nullable', 'numeric', 'min:0', 'max:5000'],
            'altitude_meters' => ['nullable', 'numeric'],
            'battery_percent' => ['nullable', 'integer', 'between:0,100'],
            'is_background' => ['sometimes', 'boolean'],
            'recorded_at' => ['nullable', 'date'],
        ];
    }
}
