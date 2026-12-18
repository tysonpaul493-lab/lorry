<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipment_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->enum('document_type', ['lr', 'eway_bill', 'pod', 'packing_list', 'invoice', 'weighbridge_slip']);
            $table->string('title', 160);
            $table->string('file_path', 500);
            $table->string('storage_disk', 32)->default('public');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['booking_id', 'document_type']);
        });

        Schema::create('lorry_receipts', function (Blueprint $table) {
            $table->id();
            $table->string('lr_number', 40)->unique();
            $table->foreignId('booking_id')->unique()->constrained('bookings')->cascadeOnDelete();
            $table->string('consignor_name', 160);
            $table->string('consignor_gstin', 15)->nullable();
            $table->string('consignee_name', 160);
            $table->string('consignee_gstin', 15)->nullable();
            $table->string('vehicle_registration', 20);
            $table->string('origin_city', 100);
            $table->string('destination_city', 100);
            $table->string('cargo_description');
            $table->decimal('weight_tonnes', 8, 2);
            $table->decimal('freight_charge', 12, 2);
            $table->enum('payment_basis', ['paid', 'to_pay', 'tbb'])->default('paid');
            $table->timestamp('issued_at')->useCurrent();
            $table->string('pdf_path', 500)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('ewaybill_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->string('eway_bill_number', 20)->unique();
            $table->string('generated_by_gstin', 15)->nullable();
            $table->string('part_b_vehicle_number', 20)->nullable();
            $table->decimal('invoice_value', 14, 2)->nullable();
            $table->timestamp('valid_from');
            $table->timestamp('valid_until');
            $table->enum('status', ['active', 'extended', 'expired', 'cancelled'])->default('active');
            $table->json('raw_payload')->nullable();
            $table->timestamps();
        });

        Schema::create('proof_of_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->unique()->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('trip_assignment_id')->constrained('trip_assignments')->cascadeOnDelete();
            $table->foreignId('driver_id')->constrained('drivers')->restrictOnDelete();
            $table->string('receiver_name', 140);
            $table->string('receiver_phone', 20);
            $table->string('pod_photo_path', 500);
            $table->string('signature_path', 500);
            $table->string('storage_disk', 32)->default('public');
            $table->decimal('delivered_lat', 10, 7)->nullable();
            $table->decimal('delivered_lng', 10, 7)->nullable();
            $table->boolean('damage_reported')->default(false);
            $table->string('remarks', 500)->nullable();
            $table->enum('verification_status', ['pending', 'verified', 'disputed'])->default('pending');
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable();
            $table->timestamp('submitted_at')->useCurrent();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->enum('channel', ['in_app', 'push', 'sms', 'email'])->default('in_app');
            $table->string('category', 50);
            $table->string('title', 180);
            $table->text('body');
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['user_id', 'read_at', 'created_at']);
        });

        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->string('subject', 180);
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->enum('status', ['open', 'closed'])->default('open');
            $table->timestamps();
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->text('body');
            $table->string('attachment_path', 500)->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['conversation_id', 'created_at']);
        });

        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number', 32)->unique();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->enum('category', ['booking', 'payment', 'tracking', 'pod', 'gst_invoice', 'sos_emergency', 'general'])->default('general');
            $table->enum('priority', ['low', 'medium', 'high', 'critical'])->default('medium');
            $table->string('subject', 180);
            $table->text('description');
            $table->enum('status', ['open', 'in_progress', 'resolved', 'closed'])->default('open');
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->text('resolution_notes')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'priority']);
        });

        Schema::create('disputes', function (Blueprint $table) {
            $table->id();
            $table->string('dispute_number', 32)->unique();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('raised_by_user_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('against_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('dispute_type', ['cargo_damage', 'shortage', 'delay', 'freight_overcharge', 'pod_mismatch', 'cancellation_fee']);
            $table->decimal('claimed_amount', 12, 2)->default(0);
            $table->text('description');
            $table->enum('status', ['open', 'under_review', 'resolved_customer', 'resolved_transporter', 'settled', 'dismissed'])->default('open');
            $table->text('resolution_summary')->nullable();
            $table->foreignId('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('reviewer_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('reviewee_user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->unsignedTinyInteger('punctuality_rating')->nullable();
            $table->unsignedTinyInteger('communication_rating')->nullable();
            $table->string('comment', 600)->nullable();
            $table->boolean('is_published')->default(true);
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 120);
            $table->string('entity_type', 100);
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 300)->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['entity_type', 'entity_id']);
            $table->index('created_at');
        });

        Schema::create('cms_contents', function (Blueprint $table) {
            $table->id();
            $table->string('section_key', 80);
            $table->string('slug', 120)->unique();
            $table->string('title', 200);
            $table->string('subtitle', 300)->nullable();
            $table->text('body');
            $table->json('metadata')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_published')->default(true);
            $table->timestamps();

            $table->index(['section_key', 'is_published']);
        });

        Schema::create('system_settings', function (Blueprint $table) {
            $table->id();
            $table->string('setting_key', 120)->unique();
            $table->text('setting_value')->nullable();
            $table->enum('value_type', ['string', 'number', 'boolean', 'json'])->default('string');
            $table->string('description')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
        Schema::dropIfExists('cms_contents');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('reviews');
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('proof_of_deliveries');
        Schema::dropIfExists('ewaybill_records');
        Schema::dropIfExists('lorry_receipts');
        Schema::dropIfExists('shipment_documents');
    }
};
