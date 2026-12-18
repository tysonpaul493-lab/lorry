<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('auctions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('load_id')->unique()->constrained('loads')->cascadeOnDelete();
            $table->string('auction_code', 32)->unique();
            $table->decimal('starting_ceiling_price', 12, 2);
            $table->decimal('reserve_price', 12, 2)->nullable();
            $table->decimal('lowest_bid_amount', 12, 2)->nullable();
            $table->unsignedBigInteger('winning_bid_id')->nullable();
            $table->unsignedInteger('bids_count')->default(0);
            $table->timestamp('starts_at');
            $table->timestamp('ends_at');
            $table->enum('status', ['scheduled', 'live', 'closed', 'awarded', 'cancelled'])->default('live');
            $table->timestamps();

            $table->index(['status', 'ends_at']);
        });

        Schema::create('bids', function (Blueprint $table) {
            $table->id();
            $table->foreignId('auction_id')->constrained('auctions')->cascadeOnDelete();
            $table->foreignId('load_id')->constrained('loads')->cascadeOnDelete();
            $table->foreignId('transporter_id')->constrained('transporters')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->nullable()->constrained('vehicles')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->unsignedSmallInteger('transit_hours_estimate')->nullable();
            $table->string('notes', 500)->nullable();
            $table->boolean('is_return_load_offer')->default(false);
            $table->unsignedSmallInteger('revision_count')->default(0);
            $table->enum('status', ['active', 'revised', 'shortlisted', 'accepted', 'rejected', 'withdrawn'])->default('active');
            $table->timestamps();

            $table->unique(['auction_id', 'transporter_id']);
            $table->index(['auction_id', 'amount']);
        });

        Schema::create('bid_revisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bid_id')->constrained('bids')->cascadeOnDelete();
            $table->decimal('previous_amount', 12, 2);
            $table->decimal('new_amount', 12, 2);
            $table->string('reason')->nullable();
            $table->timestamp('revised_at')->useCurrent();
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('booking_number', 32)->unique();
            $table->foreignId('load_id')->unique()->constrained('loads')->restrictOnDelete();
            $table->foreignId('customer_id')->constrained('customers')->restrictOnDelete();
            $table->foreignId('transporter_id')->nullable()->constrained('transporters')->nullOnDelete();
            $table->foreignId('winning_bid_id')->nullable()->constrained('bids')->nullOnDelete();
            $table->enum('booking_type', ['instant', 'bidding', 'scheduled', 'bulk', 'part_load'])->default('instant');
            $table->decimal('base_freight_amount', 12, 2);
            $table->decimal('gst_amount', 12, 2)->default(0);
            $table->decimal('total_amount', 12, 2);
            $table->unsignedTinyInteger('advance_percentage')->default(90);
            $table->decimal('advance_amount', 12, 2);
            $table->decimal('balance_amount', 12, 2);
            $table->decimal('paid_amount', 12, 2)->default(0);
            $table->enum('payment_status', ['unpaid', 'advance_pending', 'advance_paid', 'partially_paid', 'fully_paid', 'refunded'])->default('advance_pending');
            $table->enum('status', [
                'pending_transporter',
                'confirmed',
                'driver_assigned',
                'loading',
                'in_transit',
                'delivered',
                'completed',
                'cancelled',
                'disputed',
            ])->default('pending_transporter');
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->string('cancellation_reason')->nullable();
            $table->timestamps();

            $table->index(['status', 'payment_status']);
            $table->index(['customer_id', 'created_at']);
            $table->index(['transporter_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('bid_revisions');
        Schema::dropIfExists('bids');
        Schema::dropIfExists('auctions');
    }
};
