<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class SubmitBidRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->hasRole('transporter') ?? false;
    }

    public function rules(): array
    {
        return [
            'amount' => ['required', 'numeric', 'min:500', 'max:5000000'],
            'vehicle_id' => ['nullable', 'integer', 'exists:vehicles,id'],
            'transit_hours_estimate' => ['nullable', 'integer', 'min:1', 'max:500'],
            'notes' => ['nullable', 'string', 'max:500'],
            'is_return_load_offer' => ['sometimes', 'boolean'],
            'revision_reason' => ['nullable', 'string', 'max:255'],
        ];
    }
}
