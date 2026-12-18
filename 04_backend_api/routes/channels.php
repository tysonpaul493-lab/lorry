<?php

use App\Models\Auction;
use App\Models\Booking;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function (User $user, int $id) {
    return (int) $user->id === $id;
});

Broadcast::channel('marketplace.loads', function (User $user) {
    return $user->hasAnyRole(['transporter', 'driver', 'admin', 'ops_manager']);
});

Broadcast::channel('drivers.requests', function (User $user) {
    return $user->hasAnyRole(['driver', 'transporter', 'admin', 'ops_manager']);
});

Broadcast::channel('customers.{customerId}', function (User $user, int $customerId) {
    return $user->hasAnyRole(['admin', 'ops_manager']) || $user->customer?->id === $customerId;
});

Broadcast::channel('transporters.{transporterId}', function (User $user, int $transporterId) {
    return $user->hasAnyRole(['admin', 'ops_manager']) || $user->transporter?->id === $transporterId;
});

Broadcast::channel('auctions.{auctionId}', function (User $user, int $auctionId) {
    if ($user->hasAnyRole(['admin', 'ops_manager', 'transporter'])) {
        return true;
    }

    $auction = Auction::with('loadRecord')->find($auctionId);

    return $auction && $user->customer?->id === $auction->loadRecord?->customer_id;
});

Broadcast::channel('bookings.{bookingId}', function (User $user, int $bookingId) {
    if ($user->hasAnyRole(['admin', 'ops_manager', 'finance_admin'])) {
        return true;
    }

    $booking = Booking::find($bookingId);
    if (! $booking) {
        return false;
    }

    return ($user->customer && $user->customer->id === $booking->customer_id)
        || ($user->transporter && $user->transporter->id === $booking->transporter_id)
        || ($user->driver && $booking->tripAssignments()->where('driver_id', $user->driver->id)->exists());
});

Broadcast::channel('drivers.{driverId}', function (User $user, int $driverId) {
    return $user->hasAnyRole(['admin', 'ops_manager']) || $user->driver?->id === $driverId;
});

Broadcast::channel('admin.live', function (User $user) {
    return $user->hasAnyRole(['admin', 'ops_manager', 'finance_admin']);
});

Broadcast::channel('admin.alerts', function (User $user) {
    return $user->hasAnyRole(['admin', 'ops_manager', 'finance_admin']);
});
