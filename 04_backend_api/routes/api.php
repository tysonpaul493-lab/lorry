<?php

use App\Http\Controllers\Api\V1\Admin\AdminFinanceController;
use App\Http\Controllers\Api\V1\Admin\AdminGovernanceController;
use App\Http\Controllers\Api\V1\Admin\AdminOperationsController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Customer\CustomerLoadBookingController;
use App\Http\Controllers\Api\V1\Customer\CustomerPaymentController;
use App\Http\Controllers\Api\V1\Driver\DriverController;
use App\Http\Controllers\Api\V1\PublicCatalogController;
use App\Http\Controllers\Api\V1\Transporter\TransporterController;
use App\Http\Controllers\Api\V1\Webhook\RazorpayWebhookController;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public FR8 Discovery & Rate Engine
    Route::prefix('public')->group(function () {
        Route::get('/health', [PublicCatalogController::class, 'health']);
        Route::get('/catalog/vehicle-types', [PublicCatalogController::class, 'vehicleTypes']);
        Route::get('/routes/popular', [PublicCatalogController::class, 'popularRoutes']);
        Route::get('/locations/search', [PublicCatalogController::class, 'searchLocations']);
        Route::post('/freight-calculator', [PublicCatalogController::class, 'calculateFreight']);
        Route::get('/cms', [PublicCatalogController::class, 'cms']);
    });

    // Authentication
    Route::prefix('auth')->group(function () {
        Route::post('/otp/request', [AuthController::class, 'requestOtp']);
        Route::post('/otp/verify', [AuthController::class, 'verifyOtp']);
        Route::post('/admin/login', [AuthController::class, 'adminLogin']);
    });

    // Razorpay Signed Webhooks
    Route::post('/webhooks/razorpay', [RazorpayWebhookController::class, 'handle']);

    // Authenticated Routes
    Route::middleware('auth:sanctum')->group(function () {
        Broadcast::routes(['middleware' => ['auth:sanctum']]);

        Route::prefix('auth')->group(function () {
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/register-business', [AuthController::class, 'registerBusiness']);
            Route::post('/fcm-token', [AuthController::class, 'updateFcmToken']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });

        // Customer Role Routes
        Route::prefix('customer')->middleware('role:customer,admin')->group(function () {
            Route::get('/profile', [CustomerLoadBookingController::class, 'profile']);
            Route::put('/profile', [CustomerLoadBookingController::class, 'updateProfile']);
            Route::get('/loads', [CustomerLoadBookingController::class, 'loads']);
            Route::post('/loads', [CustomerLoadBookingController::class, 'storeLoad']);
            Route::get('/loads/{load}', [CustomerLoadBookingController::class, 'showLoad']);
            Route::get('/loads/{load}/bids', [CustomerLoadBookingController::class, 'compareBids']);
            Route::post('/bids/{bid}/accept', [CustomerLoadBookingController::class, 'acceptBid']);

            Route::get('/bookings', [CustomerLoadBookingController::class, 'bookings']);
            Route::get('/bookings/{booking}', [CustomerLoadBookingController::class, 'showBooking']);
            Route::get('/bookings/{booking}/tracking', [CustomerLoadBookingController::class, 'tracking']);
            Route::post('/bookings/{booking}/eway-bill', [CustomerLoadBookingController::class, 'registerEwayBill']);
            Route::post('/bookings/{booking}/reviews', [CustomerLoadBookingController::class, 'submitReview']);

            Route::post('/payments/razorpay/order', [CustomerPaymentController::class, 'createOrder']);
            Route::post('/payments/razorpay/verify', [CustomerPaymentController::class, 'verifyPayment']);
            Route::get('/invoices', [CustomerPaymentController::class, 'invoices']);
            Route::get('/notifications', [CustomerPaymentController::class, 'notifications']);
            Route::post('/notifications/{notification}/read', [CustomerPaymentController::class, 'markNotificationRead']);
            Route::get('/support-tickets', [CustomerPaymentController::class, 'supportTickets']);
            Route::post('/support-tickets', [CustomerPaymentController::class, 'storeSupportTicket']);
        });

        // Transporter Role Routes
        Route::prefix('transporter')->middleware('role:transporter,admin')->group(function () {
            Route::get('/profile', [TransporterController::class, 'profile']);
            Route::put('/profile', [TransporterController::class, 'updateProfile']);

            Route::get('/vehicles', [TransporterController::class, 'vehicles']);
            Route::post('/vehicles', [TransporterController::class, 'storeVehicle']);
            Route::post('/vehicles/{vehicle}/documents', [TransporterController::class, 'uploadVehicleDocument']);

            Route::get('/drivers', [TransporterController::class, 'drivers']);
            Route::post('/drivers', [TransporterController::class, 'storeDriver']);
            Route::post('/drivers/{driver}/documents', [TransporterController::class, 'uploadDriverDocument']);

            Route::get('/marketplace/loads', [TransporterController::class, 'marketplaceLoads']);
            Route::post('/auctions/{auction}/bids', [TransporterController::class, 'submitBid']);
            Route::get('/bids', [TransporterController::class, 'myBids']);

            Route::get('/bookings', [TransporterController::class, 'bookings']);
            Route::post('/bookings/{booking}/accept', [TransporterController::class, 'acceptInstantBooking']);
            Route::post('/bookings/{booking}/assign', [TransporterController::class, 'assignTrip']);
            Route::get('/earnings', [TransporterController::class, 'earnings']);
        });

        // Driver Role Routes
        Route::prefix('driver')->middleware('role:driver,admin')->group(function () {
            Route::get('/profile', [DriverController::class, 'profile']);
            Route::get('/requests', [DriverController::class, 'requests']);
            Route::post('/requests/{booking}/accept', [DriverController::class, 'claimBookingRequest']);
            Route::get('/assignments', [DriverController::class, 'assignments']);
            Route::get('/assignments/{assignment}', [DriverController::class, 'showAssignment']);
            Route::post('/assignments/{assignment}/accept', [DriverController::class, 'accept']);
            Route::post('/assignments/{assignment}/reject', [DriverController::class, 'reject']);
            Route::post('/assignments/{assignment}/status', [DriverController::class, 'updateStatus']);
            Route::post('/assignments/{assignment}/tracking/start', [DriverController::class, 'startTracking']);
            Route::post('/assignments/{assignment}/gps', [DriverController::class, 'ingestGps']);
            Route::post('/assignments/{assignment}/tracking/stop', [DriverController::class, 'stopTracking']);
            Route::post('/assignments/{assignment}/pod', [DriverController::class, 'submitPod']);
            Route::post('/emergency-sos', [DriverController::class, 'emergencySos']);
            Route::get('/notifications', [DriverController::class, 'notifications']);
        });

        // Admin Control Tower Routes
        Route::prefix('admin')->middleware('role:admin,ops_manager,finance_admin')->group(function () {
            Route::get('/overview', [AdminOperationsController::class, 'overview']);
            Route::get('/customers', [AdminOperationsController::class, 'customers']);
            Route::get('/transporters', [AdminOperationsController::class, 'transporters']);
            Route::get('/drivers', [AdminOperationsController::class, 'drivers']);
            Route::get('/vehicles', [AdminOperationsController::class, 'vehicles']);
            Route::get('/verifications', [AdminOperationsController::class, 'pendingVerifications']);
            Route::post('/verifications/decide', [AdminOperationsController::class, 'decideVerification']);
            Route::get('/loads', [AdminOperationsController::class, 'loads']);
            Route::get('/bookings', [AdminOperationsController::class, 'bookings']);
            Route::get('/auctions', [AdminOperationsController::class, 'auctions']);
            Route::get('/tracking/live', [AdminOperationsController::class, 'liveTracking']);

            Route::get('/payments', [AdminFinanceController::class, 'payments']);
            Route::get('/commissions', [AdminFinanceController::class, 'commissions']);
            Route::get('/settlements', [AdminFinanceController::class, 'settlements']);
            Route::post('/settlements/{settlement}/disburse', [AdminFinanceController::class, 'disburseSettlement']);
            Route::get('/invoices', [AdminFinanceController::class, 'invoices']);
            Route::get('/refunds', [AdminFinanceController::class, 'refunds']);
            Route::post('/payments/{payment}/refund', [AdminFinanceController::class, 'issueRefund']);
            Route::get('/reports/export', [AdminFinanceController::class, 'exportReportCsv']);

            Route::get('/tickets', [AdminGovernanceController::class, 'tickets']);
            Route::patch('/tickets/{ticket}', [AdminGovernanceController::class, 'updateTicket']);
            Route::get('/disputes', [AdminGovernanceController::class, 'disputes']);
            Route::patch('/disputes/{dispute}', [AdminGovernanceController::class, 'resolveDispute']);
            Route::get('/reviews', [AdminGovernanceController::class, 'reviews']);
            Route::patch('/reviews/{review}/toggle', [AdminGovernanceController::class, 'toggleReview']);
            Route::get('/cms', [AdminGovernanceController::class, 'cmsList']);
            Route::post('/cms', [AdminGovernanceController::class, 'cmsUpsert']);
            Route::get('/pricing-rules', [AdminGovernanceController::class, 'pricingRules']);
            Route::post('/pricing-rules', [AdminGovernanceController::class, 'storePricingRule']);
            Route::get('/routes', [AdminGovernanceController::class, 'routes']);
            Route::post('/routes', [AdminGovernanceController::class, 'storeRoute']);
            Route::get('/roles', [AdminGovernanceController::class, 'rolesAndPermissions']);
            Route::put('/roles/{role}/permissions', [AdminGovernanceController::class, 'syncRolePermissions']);
            Route::get('/audit-logs', [AdminGovernanceController::class, 'auditLogs']);
            Route::get('/settings', [AdminGovernanceController::class, 'settings']);
            Route::put('/settings', [AdminGovernanceController::class, 'updateSettings']);
        });
    });
});
