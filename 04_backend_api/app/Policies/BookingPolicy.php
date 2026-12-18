<?php

namespace App\Policies;

use App\Models\Booking;
use App\Models\User;

class BookingPolicy
{
    public function view(User $user, Booking $booking): bool
    {
        if ($user->hasAnyRole(['admin', 'ops_manager', 'finance_admin'])) {
            return true;
        }

        if ($user->hasRole('customer')) {
            return $user->customer?->id === $booking->customer_id;
        }

        if ($user->hasRole('transporter')) {
            return $user->transporter?->id === $booking->transporter_id;
        }

        if ($user->hasRole('driver')) {
            return $booking->tripAssignments()->where('driver_id', $user->driver?->id)->exists();
        }

        return false;
    }
}
