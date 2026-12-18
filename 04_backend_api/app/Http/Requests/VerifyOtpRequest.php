<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class VerifyOtpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', 'min:10', 'max:20'],
            'otp' => ['required', 'string', 'size:6'],
            'role' => ['sometimes', 'in:customer,transporter,driver'],
            'name' => ['sometimes', 'string', 'max:120'],
            'device_name' => ['sometimes', 'string', 'max:100'],
        ];
    }
}
