<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('routes_catalog', function (Blueprint $table) {
            $table->id();
            $table->string('origin_city', 100);
            $table->string('origin_state', 100);
            $table->decimal('origin_lat', 10, 7);
            $table->decimal('origin_lng', 10, 7);
            $table->string('destination_city', 100);
            $table->string('destination_state', 100);
            $table->decimal('destination_lat', 10, 7);
            $table->decimal('destination_lng', 10, 7);
            $table->decimal('distance_km', 8, 2);
            $table->unsignedSmallInteger('estimated_transit_hours');
            $table->boolean('is_popular')->default(true)->index();
            $table->enum('demand_level', ['normal', 'high', 'peak'])->default('normal');
            $table->unsignedInteger('historical_trips_count')->default(0);
            $table->timestamps();

            $table->unique(['origin_city', 'destination_city']);
        });

        Schema::create('pricing_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_type_id')->constrained('vehicle_types')->cascadeOnDelete();
            $table->string('origin_city', 100)->nullable();
            $table->string('destination_city', 100)->nullable();
            $table->decimal('base_rate', 10, 2);
            $table->decimal('per_km_rate', 8, 2);
            $table->decimal('market_min_multiplier', 4, 2)->default(0.90);
            $table->decimal('market_max_multiplier', 4, 2)->default(1.15);
            $table->decimal('fuel_surcharge_percent', 5, 2)->default(0);
            $table->decimal('return_load_discount_percent', 5, 2)->default(12.00);
            $table->decimal('part_load_multiplier', 4, 2)->default(0.55);
            $table->decimal('gst_percent', 5, 2)->default(12.00);
            $table->boolean('is_active')->default(true);
            $table->date('effective_from')->nullable();
            $table->timestamps();

            $table->index(['vehicle_type_id', 'origin_city', 'destination_city', 'is_active'], 'idx_pricing_rules_lookup');
        });

        Schema::create('loads', function (Blueprint $table) {
            $table->id();
            $table->string('load_number', 32)->unique();
            $table->foreignId('customer_id')->constrained('customers')->cascadeOnDelete();
            $table->foreignId('vehicle_type_id')->constrained('vehicle_types')->restrictOnDelete();
            $table->enum('booking_mode', ['instant', 'bidding', 'scheduled', 'bulk', 'part_load'])->default('bidding');
            $table->string('pickup_city', 100);
            $table->string('pickup_state', 100)->nullable();
            $table->string('pickup_address', 300);
            $table->decimal('pickup_lat', 10, 7);
            $table->decimal('pickup_lng', 10, 7);
            $table->string('drop_city', 100);
            $table->string('drop_state', 100)->nullable();
            $table->string('drop_address', 300);
            $table->decimal('drop_lat', 10, 7);
            $table->decimal('drop_lng', 10, 7);
            $table->decimal('distance_km', 8, 2);
            $table->string('cargo_type', 120);
            $table->decimal('cargo_weight_tonnes', 8, 2);
            $table->decimal('cargo_value', 14, 2)->nullable();
            $table->boolean('is_part_load')->default(false);
            $table->boolean('is_return_load_eligible')->default(true);
            $table->string('bulk_lot_code', 40)->nullable();
            $table->timestamp('pickup_scheduled_at');
            $table->decimal('estimated_price', 12, 2);
            $table->decimal('target_budget', 12, 2)->nullable();
            $table->text('special_instructions')->nullable();
            $table->enum('status', ['draft', 'open', 'bidding', 'awarded', 'booked', 'in_transit', 'completed', 'cancelled', 'expired'])->default('open');
            $table->timestamps();

            $table->index(['status', 'booking_mode', 'pickup_city', 'drop_city'], 'idx_loads_marketplace');
            $table->index(['customer_id', 'status']);
        });

        Schema::create('load_stops', function (Blueprint $table) {
            $table->id();
            $table->foreignId('load_id')->constrained('loads')->cascadeOnDelete();
            $table->unsignedTinyInteger('stop_sequence');
            $table->enum('stop_type', ['pickup', 'waypoint', 'drop']);
            $table->string('city', 100);
            $table->string('address', 300);
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->string('contact_name', 120)->nullable();
            $table->string('contact_phone', 20)->nullable();
            $table->timestamp('scheduled_window')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['load_id', 'stop_sequence']);
        });

        Schema::create('load_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('load_id')->constrained('loads')->cascadeOnDelete();
            $table->string('item_name', 160);
            $table->string('hsn_code', 20)->nullable();
            $table->string('packaging_type', 60)->default('pallets');
            $table->unsignedInteger('quantity')->default(1);
            $table->decimal('weight_kg', 10, 2);
            $table->decimal('volume_cft', 10, 2)->nullable();
            $table->boolean('is_fragile')->default(false);
            $table->boolean('is_hazmat')->default(false);
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('load_items');
        Schema::dropIfExists('load_stops');
        Schema::dropIfExists('loads');
        Schema::dropIfExists('pricing_rules');
        Schema::dropIfExists('routes_catalog');
    }
};
