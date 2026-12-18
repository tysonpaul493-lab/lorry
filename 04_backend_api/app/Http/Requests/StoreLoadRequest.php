<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreLoadRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole('customer') ?? false;
    }

    public function rules(): array
    {
        return [
            'vehicle_type_id' => ['required', 'integer', 'exists:vehicle_types,id'],
            'booking_mode' => ['required', 'in:instant,bidding,scheduled,bulk,part_load'],
            'pickup_city' => ['required', 'string', 'max:100'],
            'pickup_state' => ['nullable', 'string', 'max:100'],
            'pickup_address' => ['required', 'string', 'max:300'],
            'pickup_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'drop_city' => ['required', 'string', 'max:100'],
            'drop_state' => ['nullable', 'string', 'max:100'],
            'drop_address' => ['required', 'string', 'max:300'],
            'drop_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'drop_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'cargo_type' => ['required', 'string', 'max:120'],
            'cargo_weight_tonnes' => ['required', 'numeric', 'min:0.2', 'max:60'],
            'cargo_value' => ['nullable', 'numeric', 'min:0'],
            'is_part_load' => ['sometimes', 'boolean'],
            'is_return_load_eligible' => ['sometimes', 'boolean'],
            'bulk_lot_code' => ['nullable', 'string', 'max:40'],
            'pickup_scheduled_at' => ['required', 'date'],
            'target_budget' => ['nullable', 'numeric', 'min:500'],
            'auction_duration_hours' => ['nullable', 'integer', 'min:1', 'max:168'],
            'special_instructions' => ['nullable', 'string', 'max:1000'],
            'items' => ['sometimes', 'array'],
            'items.*.item_name' => ['required_with:items', 'string', 'max:160'],
            'items.*.weight_kg' => ['required_with:items', 'numeric', 'min:1'],
        ];
    }
}
