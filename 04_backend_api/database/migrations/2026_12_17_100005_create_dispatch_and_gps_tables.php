<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trip_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('transporter_id')->constrained('transporters')->restrictOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->restrictOnDelete();
            $table->foreignId('driver_id')->constrained('drivers')->restrictOnDelete();
            $table->enum('driver_acceptance_status', ['pending', 'accepted', 'rejected'])->default('pending');
            $table->string('rejection_reason')->nullable();
            $table->enum('current_stage', [
                'assigned',
                'en_route_pickup',
                'arrived_pickup',
                'loading_confirmed',
                'in_transit',
                'arrived_drop',
                'delivered',
                'cancelled',
            ])->default('assigned');
            $table->timestamp('accepted_at')->nullable();
            $table->timestamp('loading_confirmed_at')->nullable();
            $table->timestamp('dispatched_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->unsignedInteger('eta_minutes')->nullable();
            $table->decimal('distance_remaining_km', 8, 2)->nullable();
            $table->timestamps();

            $table->index(['driver_id', 'driver_acceptance_status', 'current_stage'], 'idx_ta_driver_stage');
        });

        Schema::create('trip_status_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trip_assignment_id')->constrained('trip_assignments')->cascadeOnDelete();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->string('from_stage', 40)->nullable();
            $table->string('to_stage', 40);
            $table->foreignId('changed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('notes', 300)->nullable();
            $table->decimal('lat', 10, 7)->nullable();
            $table->decimal('lng', 10, 7)->nullable();
            $table->timestamp('recorded_at')->useCurrent();

            $table->index(['booking_id', 'recorded_at']);
        });

        Schema::create('tracking_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trip_assignment_id')->constrained('trip_assignments')->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->enum('mode', ['foreground', 'background'])->default('foreground');
            $table->enum('status', ['active', 'paused', 'completed'])->default('active');
            $table->timestamp('started_at')->useCurrent();
            $table->timestamp('ended_at')->nullable();
            $table->timestamp('last_ping_at')->nullable();
            $table->unsignedInteger('total_points')->default(0);
            $table->decimal('distance_covered_km', 8, 2)->default(0);

            $table->index(['trip_assignment_id', 'status']);
        });

        Schema::create('gps_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tracking_session_id')->nullable()->constrained('tracking_sessions')->nullOnDelete();
            $table->foreignId('trip_assignment_id')->constrained('trip_assignments')->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->decimal('speed_kmh', 6, 2)->nullable();
            $table->decimal('heading', 6, 2)->nullable();
            $table->decimal('accuracy_meters', 7, 2)->nullable();
            $table->decimal('altitude_meters', 8, 2)->nullable();
            $table->unsignedTinyInteger('battery_percent')->nullable();
            $table->boolean('is_background')->default(false);
            $table->timestamp('recorded_at');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['trip_assignment_id', 'recorded_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gps_locations');
        Schema::dropIfExists('tracking_sessions');
        Schema::dropIfExists('trip_status_history');
        Schema::dropIfExists('trip_assignments');
    }
};
