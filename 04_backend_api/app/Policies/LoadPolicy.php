<?php

namespace App\Policies;

use App\Models\Load;
use App\Models\User;

class LoadPolicy
{
    public function view(User $user, Load $load): bool
    {
        if ($user->hasAnyRole(['admin', 'ops_manager'])) {
            return true;
        }

        if ($user->hasRole('customer')) {
            return $user->customer?->id === $load->customer_id;
        }

        return $user->hasRole('transporter') && in_array($load->status, ['open', 'bidding'], true);
    }

    public function update(User $user, Load $load): bool
    {
        return $user->hasRole('customer') && $user->customer?->id === $load->customer_id;
    }
}
