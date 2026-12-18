<?php

namespace Database\Seeders;

use App\Models\Auction;
use App\Models\Bid;
use App\Models\BusinessProfile;
use App\Models\CmsContent;
use App\Models\Customer;
use App\Models\Driver;
use App\Models\Load;
use App\Models\Permission;
use App\Models\PricingRule;
use App\Models\Role;
use App\Models\RouteCatalog;
use App\Models\SystemSetting;
use App\Models\Transporter;
use App\Models\User;
use App\Models\Vehicle;
use App\Models\VehicleType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $roles = collect([
            ['name' => 'Super Admin', 'slug' => 'admin', 'description' => 'Full platform administrative control'],
            ['name' => 'Operations Manager', 'slug' => 'ops_manager', 'description' => 'Fleet verification, dispatch & disputes'],
            ['name' => 'Finance Admin', 'slug' => 'finance_admin', 'description' => 'Razorpay reconciliation, commissions & settlements'],
            ['name' => 'Customer', 'slug' => 'customer', 'description' => 'Business booking trucks and publishing freight'],
            ['name' => 'Transporter', 'slug' => 'transporter', 'description' => 'Fleet owner bidding and assigning trips'],
            ['name' => 'Driver', 'slug' => 'driver', 'description' => 'Field operator streaming GPS and e-POD'],
        ])->mapWithKeys(fn (array $r) => [$r['slug'] => Role::updateOrCreate(['slug' => $r['slug']], $r)]);

        $permissions = collect([
            ['name' => 'Manage Customers & Transporters', 'slug' => 'entities.manage', 'module' => 'users'],
            ['name' => 'Verify KYC & Documents', 'slug' => 'verifications.decide', 'module' => 'compliance'],
            ['name' => 'Manage Loads & Bookings', 'slug' => 'operations.manage', 'module' => 'operations'],
            ['name' => 'Reconcile Payments & Settlements', 'slug' => 'finance.manage', 'module' => 'finance'],
            ['name' => 'Manage CMS & Pricing Rules', 'slug' => 'cms_pricing.manage', 'module' => 'config'],
            ['name' => 'Manage RBAC & Audit Logs', 'slug' => 'governance.manage', 'module' => 'security'],
        ])->map(fn (array $p) => Permission::updateOrCreate(['slug' => $p['slug']], $p));

        $roles['admin']->permissions()->sync($permissions->pluck('id'));
        $roles['ops_manager']->permissions()->sync($permissions->whereIn('slug', ['entities.manage', 'verifications.decide', 'operations.manage'])->pluck('id'));
        $roles['finance_admin']->permissions()->sync($permissions->whereIn('slug', ['finance.manage'])->pluck('id'));

        $vehicleTypesData = [
            ['CONT_20FT', '20 Feet Container Truck', 'container', 20, 8, 8, 6, 10, 6, 36, 7500, ['FMCG', 'Retail', 'E-Commerce', 'Packaged Food'], 'container_fleet_bay', 1],
            ['CONT_22FT', '22 Feet Container Truck', 'container', 22, 8, 8, 6, 10, 6, 39, 8200, ['Retail', 'Beverages', 'Apparel', 'Hardware'], 'container_fleet_bay', 2],
            ['CONT_24FT', '24 Feet Container Truck', 'container', 24, 8, 8, 6, 14, 6, 42, 9200, ['Consumer Goods', 'Pharmaceuticals', 'Textiles'], 'container_fleet_bay', 3],
            ['CONT_32FT_SXL', '32 Feet Single Axle (SXL) Container', 'container', 32, 8, 9, 7, 9, 6, 46, 11500, ['Electronics', 'Paper Products', 'White Goods'], 'hero_highway_truck', 4],
            ['CONT_32FT_MXL', '32 Feet Multi Axle (MXL) Container', 'container', 32, 8, 9, 15, 18, 10, 58, 14500, ['Heavy Electronics', 'Chemicals', 'FMCG', 'Industrial Retail'], 'hero_highway_truck', 5],
            ['OPEN_19FT', '19 Feet Open Body Truck', 'open', 19, 7.5, 7, 6, 12, 6, 35, 7000, ['Palletized Cargo', 'Construction Supplies', 'Machinery'], 'open_body_heavy_truck', 6],
            ['OPEN_10_TYRE', '10 Tyre Open Body Lorry', 'open', 24, 7.5, 7.5, 12, 18, 10, 54, 13000, ['Steel', 'Cement', 'Heavy Construction', 'Industrial Bulk'], 'open_body_heavy_truck', 7],
            ['OPEN_12_TYRE', '12 Tyre Heavy Open Truck', 'open', 24, 8, 8, 18, 21, 12, 62, 16500, ['Steel Coils', 'Agri Bulk', 'Minerals', 'Pipes'], 'open_body_heavy_truck', 8],
            ['OPEN_14_TYRE', '14 Tyre Multi-Axle Open Truck', 'open', 26, 8, 8, 21, 25, 14, 70, 19500, ['Heavy Engineering', 'Tiles', 'Bulk Industrial'], 'open_body_heavy_truck', 9],
            ['OPEN_16_TYRE', '16 Tyre Extra-Heavy Lorry', 'open', 28, 8, 8, 25, 31, 16, 82, 23500, ['Infrastructure Steel', 'Cement Clinker', 'Plant Equipment'], 'open_body_heavy_truck', 10],
        ];

        $vtypes = [];
        foreach ($vehicleTypesData as $row) {
            $vt = VehicleType::updateOrCreate(
                ['code' => $row[0]],
                [
                    'name' => $row[1],
                    'category' => $row[2],
                    'length_ft' => $row[3],
                    'width_ft' => $row[4],
                    'height_ft' => $row[5],
                    'payload_min_tonnes' => $row[6],
                    'payload_max_tonnes' => $row[7],
                    'tyre_count' => $row[8],
                    'base_rate_per_km' => $row[9],
                    'minimum_charge' => $row[10],
                    'suitable_goods' => $row[11],
                    'image_key' => $row[12],
                    'sort_order' => $row[13],
                    'is_active' => true,
                ]
            );
            $vtypes[$row[0]] = $vt;

            PricingRule::updateOrCreate(
                ['vehicle_type_id' => $vt->id, 'origin_city' => null, 'destination_city' => null],
                [
                    'base_rate' => $vt->minimum_charge,
                    'per_km_rate' => $vt->base_rate_per_km,
                    'market_min_multiplier' => 0.90,
                    'market_max_multiplier' => 1.15,
                    'fuel_surcharge_percent' => 0,
                    'return_load_discount_percent' => 12,
                    'part_load_multiplier' => 0.55,
                    'gst_percent' => 12,
                    'is_active' => true,
                ]
            );
        }

        $routes = [
            ['Bengaluru', 'Karnataka', 12.9715987, 77.5945627, 'Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 346, 9, 'high', 1840],
            ['Delhi', 'Delhi', 28.6139391, 77.2090212, 'Jaipur', 'Rajasthan', 26.9124336, 75.7872709, 281, 7, 'high', 1520],
            ['Mumbai', 'Maharashtra', 19.0759837, 72.8776559, 'Delhi', 'Delhi', 28.6139391, 77.2090212, 1414, 34, 'peak', 2390],
            ['Pune', 'Maharashtra', 18.5204303, 73.8567437, 'Bengaluru', 'Karnataka', 12.9715987, 77.5945627, 842, 19, 'high', 1410],
            ['Hyderabad', 'Telangana', 17.3850440, 78.4866710, 'Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 627, 14, 'normal', 980],
            ['Ahmedabad', 'Gujarat', 23.0225050, 72.5713621, 'Mumbai', 'Maharashtra', 19.0759837, 72.8776559, 526, 12, 'peak', 1760],
            ['Chennai', 'Tamil Nadu', 13.0826802, 80.2707184, 'Coimbatore', 'Tamil Nadu', 11.0168445, 76.9558321, 505, 11, 'normal', 890],
            ['Kolkata', 'West Bengal', 22.5726460, 88.3638950, 'Delhi', 'Delhi', 28.6139391, 77.2090212, 1534, 38, 'normal', 740],
        ];

        foreach ($routes as $rt) {
            RouteCatalog::updateOrCreate(
                ['origin_city' => $rt[0], 'destination_city' => $rt[4]],
                [
                    'origin_state' => $rt[1],
                    'origin_lat' => $rt[2],
                    'origin_lng' => $rt[3],
                    'destination_state' => $rt[5],
                    'destination_lat' => $rt[6],
                    'destination_lng' => $rt[7],
                    'distance_km' => $rt[8],
                    'estimated_transit_hours' => $rt[9],
                    'is_popular' => true,
                    'demand_level' => $rt[10],
                    'historical_trips_count' => $rt[11],
                ]
            );
        }

        $settings = [
            ['platform_commission_percent', '6.5', 'number', 'Default platform commission percentage on gross freight'],
            ['default_advance_percent', '90', 'number', 'Default advance payment percentage upon loading confirmation'],
            ['gst_freight_percent', '12', 'number', 'GST percentage applicable to GTA freight services'],
            ['return_load_discount_percent', '12', 'number', 'Discount incentive for matched return-load lanes'],
            ['auto_lr_on_loading', 'true', 'boolean', 'Auto-generate Lorry Receipt on driver loading confirmation'],
            ['live_tracking_interval_seconds', '15', 'number', 'Driver GPS ping cadence in seconds'],
        ];
        foreach ($settings as $st) {
            SystemSetting::updateOrCreate(
                ['setting_key' => $st[0]],
                ['setting_value' => $st[1], 'value_type' => $st[2], 'description' => $st[3]]
            );
        }

        $cmsItems = [
            ['benefit', 'benefit-transparent', 'Zero Hidden Freight Markups', 'Market-backed spot pricing', 'Every rate quote shows real lane median benchmarks, market min/max bands, and itemized GST before booking.', 1],
            ['benefit', 'benefit-instant-lr', 'Instant Digital LR & E-Way Sync', 'Paperless statutory compliance', 'Lorry Receipts auto-issue upon truck loading confirmation alongside verified GST E-Way Bill Part-A/Part-B records.', 2],
            ['benefit', 'benefit-tracking', 'Real-Time Highway Telemetry', 'Live GPS + milestone alerts', 'Track assigned vehicles from pickup dock to delivery gate with OSRM ETA recalculation and instant e-POD capture.', 3],
            ['benefit', 'benefit-bidding', 'Competitive Reverse Auctions', 'Save up to 12% on return loads', 'Publish loads to 95,000+ verified fleet trucks and compare transparent bids side by side.', 4],
            ['compliance', 'doc-lr', 'Lorry Receipt (LR / Bilty)', 'Auto-generated carriage contract', 'FR8Pulse issues a compliant digital LR the moment loading is confirmed, binding consignor, consignee, and vehicle registration.', 1],
            ['compliance', 'doc-eway', 'GST E-Way Bill Compliance', 'Part-A & Part-B vehicle sync', 'Attach your 12-digit E-Way Bill number to every consignment valued above ₹50,000 with instant Part-B vehicle updates.', 2],
            ['compliance', 'doc-pod', 'Digital Proof of Delivery (e-POD)', 'Photo + receiver signature', 'Drivers capture signed POD photos and digital receiver signatures at drop-off, accelerating balance clearance and transporter settlements.', 3],
            ['testimonial', 'testi-1', 'Apex Consumer Packaging Pvt Ltd', 'Supply Chain Head, Bengaluru', 'Moving 32ft MXL containers from Bengaluru to Chennai became predictable and 11% cheaper through reverse bidding.', 1],
            ['testimonial', 'testi-2', 'Shree Balaji Roadlines', 'Verified Fleet Partner (48 Trucks)', 'Return-load alerts cut our empty backhaul miles on Mumbai-Delhi corridors and settlements arrive within 24 hours of e-POD.', 2],
            ['faq', 'faq-ftl', 'What is Full Truck Load (FTL) vs Part-Load?', 'Booking modes', 'FTL dedicates an entire container or open lorry exclusively to your consignment. Modular Part-Load lets smaller loads share corridor capacity.', 1],
            ['faq', 'faq-pay', 'How do freight payments and settlements work?', '90% Advance / 10% Balance', 'Shippers pay 90% advance and 10% balance upon verified e-POD through Razorpay-secured checkout with automated GST invoices.', 2],
            ['faq', 'faq-docs', 'When is the Lorry Receipt (LR) generated?', 'Automated compliance', 'The digital LR is issued immediately when the assigned driver confirms cargo loading at pickup.', 3],
        ];
        foreach ($cmsItems as $c) {
            CmsContent::updateOrCreate(
                ['slug' => $c[1]],
                ['section_key' => $c[0], 'title' => $c[2], 'subtitle' => $c[3], 'body' => $c[4], 'sort_order' => $c[5], 'is_published' => true]
            );
        }

        // Seed Admin User
        $admin = User::updateOrCreate(
            ['email' => 'admin@fr8pulse.local'],
            [
                'uuid' => (string) Str::uuid(),
                'name' => 'FR8Pulse Control Admin',
                'phone' => '+919000000001',
                'password' => Hash::make('Admin@12345'),
                'primary_role' => 'admin',
                'status' => 'active',
                'email_verified_at' => now(),
                'phone_verified_at' => now(),
            ]
        );
        $admin->roles()->sync([$roles['admin']->id]);

        // Seed Sample Customer
        $custUser = User::updateOrCreate(
            ['phone' => '+919876543210'],
            [
                'uuid' => (string) Str::uuid(),
                'name' => 'Deccan Agro Industries',
                'email' => 'dispatch@deccanagro.example',
                'primary_role' => 'customer',
                'status' => 'active',
                'phone_verified_at' => now(),
            ]
        );
        $custUser->roles()->sync([$roles['customer']->id]);
        $custBp = BusinessProfile::updateOrCreate(
            ['user_id' => $custUser->id],
            [
                'legal_name' => 'Deccan Agro Industries Pvt Ltd',
                'trade_name' => 'Deccan Agro',
                'gstin' => '29AABCD1234F1Z5',
                'pan' => 'AABCD1234F',
                'business_type' => 'fmcg',
                'address_line1' => 'Plot 42, Peenya Industrial Area',
                'city' => 'Bengaluru',
                'state' => 'Karnataka',
                'pincode' => '560058',
                'gst_verification_status' => 'verified',
                'gst_verified_at' => now(),
            ]
        );
        $customer = Customer::updateOrCreate(
            ['user_id' => $custUser->id],
            [
                'business_profile_id' => $custBp->id,
                'company_name' => 'Deccan Agro Industries Pvt Ltd',
                'payment_terms' => 'advance_90_10',
                'kyc_status' => 'verified',
            ]
        );

        // Seed Sample Transporter + Fleet + Driver
        $transUser = User::updateOrCreate(
            ['phone' => '+919876500001'],
            [
                'uuid' => (string) Str::uuid(),
                'name' => 'Kaveri Express Fleet Pvt Ltd',
                'email' => 'fleet@kaveriexpress.example',
                'primary_role' => 'transporter',
                'status' => 'active',
                'phone_verified_at' => now(),
            ]
        );
        $transUser->roles()->sync([$roles['transporter']->id]);
        $transBp = BusinessProfile::updateOrCreate(
            ['user_id' => $transUser->id],
            [
                'legal_name' => 'Kaveri Express Fleet Pvt Ltd',
                'trade_name' => 'Kaveri Express',
                'gstin' => '33AABCK9988M1Z2',
                'pan' => 'AABCK9988M',
                'business_type' => 'fleet_owner',
                'address_line1' => 'Transport Nagar, Madhavaram',
                'city' => 'Chennai',
                'state' => 'Tamil Nadu',
                'pincode' => '600060',
                'gst_verification_status' => 'verified',
                'gst_verified_at' => now(),
            ]
        );
        $transporter = Transporter::updateOrCreate(
            ['user_id' => $transUser->id],
            [
                'business_profile_id' => $transBp->id,
                'company_name' => 'Kaveri Express Fleet Pvt Ltd',
                'fleet_size' => 2,
                'operating_states' => ['Karnataka', 'Tamil Nadu', 'Maharashtra'],
                'bank_account_name' => 'Kaveri Express Fleet Pvt Ltd',
                'bank_account_number' => '50200012345678',
                'bank_ifsc' => 'HDFC0000123',
                'verification_status' => 'verified',
                'verified_at' => now(),
            ]
        );

        $vehicle1 = Vehicle::updateOrCreate(
            ['registration_number' => 'TN01AB4521'],
            [
                'transporter_id' => $transporter->id,
                'vehicle_type_id' => $vtypes['CONT_32FT_MXL']->id,
                'make_model' => 'BharatBenz 2823R',
                'manufacture_year' => 2024,
                'payload_capacity_tonnes' => 18,
                'fastag_id' => 'FTAG33981201',
                'current_city' => 'Bengaluru',
                'status' => 'available',
                'verification_status' => 'verified',
            ]
        );

        $driverUser = User::updateOrCreate(
            ['phone' => '+919876511111'],
            [
                'uuid' => (string) Str::uuid(),
                'name' => 'Ramesh Kumar',
                'primary_role' => 'driver',
                'status' => 'active',
                'phone_verified_at' => now(),
            ]
        );
        $driverUser->roles()->sync([$roles['driver']->id]);
        Driver::updateOrCreate(
            ['user_id' => $driverUser->id],
            [
                'transporter_id' => $transporter->id,
                'full_name' => 'Ramesh Kumar',
                'phone' => '+919876511111',
                'license_number' => 'TN0120180045678',
                'license_expiry' => now()->addYears(5)->toDateString(),
                'aadhaar_last4' => '4821',
                'availability_status' => 'available',
                'kyc_status' => 'verified',
            ]
        );

        // Seed Active Sample Load + Auction
        $sampleLoad = Load::updateOrCreate(
            ['load_number' => 'LD-DEMO-1001'],
            [
                'customer_id' => $customer->id,
                'vehicle_type_id' => $vtypes['CONT_32FT_MXL']->id,
                'booking_mode' => 'bidding',
                'pickup_city' => 'Bengaluru',
                'pickup_state' => 'Karnataka',
                'pickup_address' => 'Peenya Phase 2, Bengaluru',
                'pickup_lat' => 12.9715987,
                'pickup_lng' => 77.5945627,
                'drop_city' => 'Chennai',
                'drop_state' => 'Tamil Nadu',
                'drop_address' => 'Sriperumbudur Logistics Park, Chennai',
                'drop_lat' => 13.0826802,
                'drop_lng' => 80.2707184,
                'distance_km' => 346,
                'cargo_type' => 'Packaged FMCG Cartons',
                'cargo_weight_tonnes' => 16.5,
                'cargo_value' => 1250000,
                'is_part_load' => false,
                'is_return_load_eligible' => true,
                'pickup_scheduled_at' => now()->addHours(18),
                'estimated_price' => 22250,
                'target_budget' => 23000,
                'status' => 'bidding',
            ]
        );

        $auction = Auction::updateOrCreate(
            ['load_id' => $sampleLoad->id],
            [
                'auction_code' => 'AUC-DEMO-1001',
                'starting_ceiling_price' => 24500,
                'reserve_price' => 20000,
                'lowest_bid_amount' => 21800,
                'bids_count' => 1,
                'starts_at' => now()->subHour(),
                'ends_at' => now()->addHours(24),
                'status' => 'live',
            ]
        );

        Bid::updateOrCreate(
            ['auction_id' => $auction->id, 'transporter_id' => $transporter->id],
            [
                'load_id' => $sampleLoad->id,
                'vehicle_id' => $vehicle1->id,
                'amount' => 21800,
                'transit_hours_estimate' => 9,
                'notes' => 'GPS-enabled BharatBenz 32ft MXL ready near Peenya.',
                'is_return_load_offer' => true,
                'status' => 'active',
            ]
        );
    }
}
