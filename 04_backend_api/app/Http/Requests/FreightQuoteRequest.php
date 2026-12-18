<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FreightQuoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'origin_city' => ['required', 'string', 'max:100'],
            'destination_city' => ['required', 'string', 'max:100'],
            'vehicle_type_id' => ['required', 'integer', 'exists:vehicle_types,id'],
            'origin_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'origin_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'destination_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'destination_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'cargo_weight_tonnes' => ['nullable', 'numeric', 'min:0.1', 'max:80'],
            'is_part_load' => ['sometimes', 'boolean'],
            'is_return_load' => ['sometimes', 'boolean'],
        ];
    }
}
