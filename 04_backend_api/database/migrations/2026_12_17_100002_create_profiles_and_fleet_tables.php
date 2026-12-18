<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('business_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('legal_name', 180);
            $table->string('trade_name', 180)->nullable();
            $table->string('gstin', 15)->nullable()->unique();
            $table->string('pan', 10)->nullable();
            $table->string('cin', 25)->nullable();
            $table->enum('business_type', [
                'manufacturer',
                'trader',
                'ecommerce',
                'fmcg',
                'fleet_owner',
                'broker_agency',
                'enterprise',
            ])->default('trader');
            $table->string('address_line1');
            $table->string('city', 100);
            $table->string('state', 100);
            $table->string('pincode', 10);
            $table->enum('gst_verification_status', ['unverified', 'pending', 'verified', 'rejected'])->default('pending');
            $table->timestamp('gst_verified_at')->nullable();
            $table->string('rejection_reason')->nullable();
            $table->timestamps();

            $table->index('gst_verification_status');
        });

        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('business_profile_id')->nullable()->constrained('business_profiles')->nullOnDelete();
            $table->string('company_name', 180);
            $table->decimal('credit_limit', 14, 2)->default(0);
            $table->enum('payment_terms', ['advance_90_10', 'advance_100', 'net_15', 'net_30'])->default('advance_90_10');
            $table->unsignedInteger('total_bookings')->default(0);
            $table->decimal('rating_avg', 3, 2)->default(5.00);
            $table->enum('kyc_status', ['pending', 'verified', 'rejected'])->default('pending');
            $table->timestamps();
        });

        Schema::create('transporters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('business_profile_id')->nullable()->constrained('business_profiles')->nullOnDelete();
            $table->string('company_name', 180);
            $table->unsignedInteger('fleet_size')->default(0);
            $table->json('operating_states')->nullable();
            $table->json('preferred_lanes')->nullable();
            $table->string('bank_account_name', 140)->nullable();
            $table->string('bank_account_number', 40)->nullable();
            $table->string('bank_ifsc', 15)->nullable();
            $table->string('upi_id', 120)->nullable();
            $table->decimal('commission_rate_override', 5, 2)->nullable();
            $table->decimal('rating_avg', 3, 2)->default(5.00);
            $table->unsignedInteger('total_completed_trips')->default(0);
            $table->enum('verification_status', ['pending', 'verified', 'rejected', 'suspended'])->default('pending');
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();

            $table->index('verification_status');
        });

        Schema::create('drivers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('transporter_id')->nullable()->constrained('transporters')->nullOnDelete();
            $table->string('full_name', 140);
            $table->string('phone', 20)->unique();
            $table->string('license_number', 40)->unique();
            $table->date('license_expiry');
            $table->string('aadhaar_last4', 4)->nullable();
            $table->string('emergency_contact_name', 120)->nullable();
            $table->string('emergency_contact_phone', 20)->nullable();
            $table->enum('availability_status', ['available', 'on_trip', 'offline', 'suspended'])->default('available');
            $table->enum('kyc_status', ['pending', 'verified', 'rejected'])->default('pending');
            $table->decimal('rating_avg', 3, 2)->default(5.00);
            $table->decimal('current_lat', 10, 7)->nullable();
            $table->decimal('current_lng', 10, 7)->nullable();
            $table->timestamp('last_location_at')->nullable();
            $table->timestamps();

            $table->index(['availability_status', 'kyc_status']);
        });

        Schema::create('vehicle_types', function (Blueprint $table) {
            $table->id();
            $table->string('code', 40)->unique();
            $table->string('name', 100);
            $table->enum('category', ['container', 'open', 'trailer', 'reefer', 'lcv']);
            $table->decimal('length_ft', 5, 2);
            $table->decimal('width_ft', 5, 2);
            $table->decimal('height_ft', 5, 2);
            $table->decimal('payload_min_tonnes', 6, 2);
            $table->decimal('payload_max_tonnes', 6, 2);
            $table->unsignedTinyInteger('tyre_count');
            $table->decimal('base_rate_per_km', 8, 2);
            $table->decimal('minimum_charge', 10, 2);
            $table->json('suitable_goods')->nullable();
            $table->string('image_key', 120)->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transporter_id')->constrained('transporters')->cascadeOnDelete();
            $table->foreignId('vehicle_type_id')->constrained('vehicle_types')->restrictOnDelete();
            $table->string('registration_number', 20)->unique();
            $table->string('make_model', 100)->nullable();
            $table->unsignedSmallInteger('manufacture_year')->nullable();
            $table->string('chassis_number', 40)->nullable();
            $table->decimal('payload_capacity_tonnes', 6, 2);
            $table->string('gps_device_imei', 32)->nullable();
            $table->string('fastag_id', 40)->nullable();
            $table->string('current_city', 100)->nullable();
            $table->decimal('current_lat', 10, 7)->nullable();
            $table->decimal('current_lng', 10, 7)->nullable();
            $table->enum('status', ['available', 'assigned', 'in_transit', 'maintenance', 'inactive'])->default('available');
            $table->enum('verification_status', ['pending', 'verified', 'rejected'])->default('pending');
            $table->timestamps();

            $table->index(['transporter_id', 'status']);
        });

        Schema::create('vehicle_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->enum('document_type', ['rc', 'insurance', 'fitness', 'national_permit', 'puc', 'tax_receipt']);
            $table->string('document_number', 80);
            $table->string('file_path', 500);
            $table->string('storage_disk', 32)->default('public');
            $table->date('expiry_date')->nullable();
            $table->enum('verification_status', ['pending', 'verified', 'rejected'])->default('pending');
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->string('rejection_reason')->nullable();
            $table->timestamps();

            $table->index(['verification_status', 'expiry_date']);
        });

        Schema::create('driver_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driver_id')->constrained('drivers')->cascadeOnDelete();
            $table->enum('document_type', ['driving_license', 'aadhaar', 'pan', 'police_verification', 'medical_fitness']);
            $table->string('document_number', 80);
            $table->string('file_path', 500);
            $table->string('storage_disk', 32)->default('public');
            $table->date('expiry_date')->nullable();
            $table->enum('verification_status', ['pending', 'verified', 'rejected'])->default('pending');
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->string('rejection_reason')->nullable();
            $table->timestamps();

            $table->index(['verification_status', 'expiry_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('driver_documents');
        Schema::dropIfExists('vehicle_documents');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('vehicle_types');
        Schema::dropIfExists('drivers');
        Schema::dropIfExists('transporters');
        Schema::dropIfExists('customers');
        Schema::dropIfExists('business_profiles');
    }
};
