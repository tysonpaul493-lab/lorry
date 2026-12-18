-- ============================================================================
-- FR8Pulse Logistics Marketplace — Canonical MySQL 8.0 Schema DDL
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS fr8_logistics
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fr8_logistics;

-- 1. AUTHENTICATION & RBAC
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  uuid CHAR(36) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NULL UNIQUE,
  phone VARCHAR(20) NULL UNIQUE,
  password VARCHAR(255) NULL,
  avatar_url VARCHAR(500) NULL,
  primary_role ENUM('customer','transporter','driver','admin','ops_manager','finance_admin') NOT NULL DEFAULT 'customer',
  status ENUM('active','pending_verification','suspended','blocked') NOT NULL DEFAULT 'active',
  phone_verified_at TIMESTAMP NULL,
  email_verified_at TIMESTAMP NULL,
  fcm_token VARCHAR(500) NULL,
  last_login_at TIMESTAMP NULL,
  remember_token VARCHAR(100) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  INDEX idx_users_role_status (primary_role, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  module VARCHAR(60) NOT NULL,
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_permissions_module (module)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS role_user (
  role_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id, user_id),
  CONSTRAINT fk_role_user_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_role_user_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS permission_role (
  permission_id BIGINT UNSIGNED NOT NULL,
  role_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (permission_id, role_id),
  CONSTRAINT fk_perm_role_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_perm_role_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS otp_verifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  role_hint VARCHAR(32) NOT NULL DEFAULT 'customer',
  otp_hash VARCHAR(255) NOT NULL,
  channel ENUM('sms','whatsapp','dev_log') NOT NULL DEFAULT 'sms',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at TIMESTAMP NOT NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_otp_phone_exp (phone, expires_at)
) ENGINE=InnoDB;

-- 2. BUSINESS & PARTICIPANT PROFILES
CREATE TABLE IF NOT EXISTS business_profiles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  legal_name VARCHAR(180) NOT NULL,
  trade_name VARCHAR(180) NULL,
  gstin VARCHAR(15) NULL UNIQUE,
  pan VARCHAR(10) NULL,
  cin VARCHAR(25) NULL,
  business_type ENUM('manufacturer','trader','ecommerce','fmcg','fleet_owner','broker_agency','enterprise') NOT NULL DEFAULT 'trader',
  address_line1 VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  gst_verification_status ENUM('unverified','pending','verified','rejected') NOT NULL DEFAULT 'pending',
  gst_verified_at TIMESTAMP NULL,
  rejection_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_bp_gst_status (gst_verification_status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  business_profile_id BIGINT UNSIGNED NULL,
  company_name VARCHAR(180) NOT NULL,
  credit_limit DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  payment_terms ENUM('advance_90_10','advance_100','net_15','net_30') NOT NULL DEFAULT 'advance_90_10',
  total_bookings INT UNSIGNED NOT NULL DEFAULT 0,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  kyc_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_customers_bp FOREIGN KEY (business_profile_id) REFERENCES business_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transporters (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  business_profile_id BIGINT UNSIGNED NULL,
  company_name VARCHAR(180) NOT NULL,
  fleet_size INT UNSIGNED NOT NULL DEFAULT 0,
  operating_states JSON NULL,
  preferred_lanes JSON NULL,
  bank_account_name VARCHAR(140) NULL,
  bank_account_number VARCHAR(40) NULL,
  bank_ifsc VARCHAR(15) NULL,
  upi_id VARCHAR(120) NULL,
  commission_rate_override DECIMAL(5,2) NULL,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  total_completed_trips INT UNSIGNED NOT NULL DEFAULT 0,
  verification_status ENUM('pending','verified','rejected','suspended') NOT NULL DEFAULT 'pending',
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_transporters_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_transporters_bp FOREIGN KEY (business_profile_id) REFERENCES business_profiles(id) ON DELETE SET NULL,
  INDEX idx_transporters_status (verification_status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS drivers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL UNIQUE,
  transporter_id BIGINT UNSIGNED NULL,
  full_name VARCHAR(140) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  license_number VARCHAR(40) NOT NULL UNIQUE,
  license_expiry DATE NOT NULL,
  aadhaar_last4 VARCHAR(4) NULL,
  emergency_contact_name VARCHAR(120) NULL,
  emergency_contact_phone VARCHAR(20) NULL,
  availability_status ENUM('available','on_trip','offline','suspended') NOT NULL DEFAULT 'available',
  kyc_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 5.00,
  current_lat DECIMAL(10,7) NULL,
  current_lng DECIMAL(10,7) NULL,
  last_location_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_drivers_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_drivers_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE SET NULL,
  INDEX idx_drivers_status (availability_status, kyc_status)
) ENGINE=InnoDB;

-- 3. FLEET CATALOG, VEHICLES & COMPLIANCE DOCUMENTS
CREATE TABLE IF NOT EXISTS vehicle_types (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  category ENUM('container','open','trailer','reefer','lcv') NOT NULL,
  length_ft DECIMAL(5,2) NOT NULL,
  width_ft DECIMAL(5,2) NOT NULL,
  height_ft DECIMAL(5,2) NOT NULL,
  payload_min_tonnes DECIMAL(6,2) NOT NULL,
  payload_max_tonnes DECIMAL(6,2) NOT NULL,
  tyre_count TINYINT UNSIGNED NOT NULL,
  base_rate_per_km DECIMAL(8,2) NOT NULL,
  minimum_charge DECIMAL(10,2) NOT NULL,
  suitable_goods JSON NULL,
  image_key VARCHAR(120) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  transporter_id BIGINT UNSIGNED NOT NULL,
  vehicle_type_id BIGINT UNSIGNED NOT NULL,
  registration_number VARCHAR(20) NOT NULL UNIQUE,
  make_model VARCHAR(100) NULL,
  manufacture_year SMALLINT UNSIGNED NULL,
  chassis_number VARCHAR(40) NULL,
  payload_capacity_tonnes DECIMAL(6,2) NOT NULL,
  gps_device_imei VARCHAR(32) NULL,
  fastag_id VARCHAR(40) NULL,
  current_city VARCHAR(100) NULL,
  current_lat DECIMAL(10,7) NULL,
  current_lng DECIMAL(10,7) NULL,
  status ENUM('available','assigned','in_transit','maintenance','inactive') NOT NULL DEFAULT 'available',
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vehicles_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE CASCADE,
  CONSTRAINT fk_vehicles_type FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(id) ON DELETE RESTRICT,
  INDEX idx_vehicles_transporter_status (transporter_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vehicle_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  document_type ENUM('rc','insurance','fitness','national_permit','puc','tax_receipt') NOT NULL,
  document_number VARCHAR(80) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  storage_disk VARCHAR(32) NOT NULL DEFAULT 'public',
  expiry_date DATE NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  verified_by BIGINT UNSIGNED NULL,
  verified_at TIMESTAMP NULL,
  rejection_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_vdoc_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  CONSTRAINT fk_vdoc_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_vdoc_status (verification_status, expiry_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS driver_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  driver_id BIGINT UNSIGNED NOT NULL,
  document_type ENUM('driving_license','aadhaar','pan','police_verification','medical_fitness') NOT NULL,
  document_number VARCHAR(80) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  storage_disk VARCHAR(32) NOT NULL DEFAULT 'public',
  expiry_date DATE NULL,
  verification_status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  verified_by BIGINT UNSIGNED NULL,
  verified_at TIMESTAMP NULL,
  rejection_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ddoc_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE,
  CONSTRAINT fk_ddoc_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_ddoc_status (verification_status, expiry_date)
) ENGINE=InnoDB;

-- 4. PRICING, ROUTES & LOADS
CREATE TABLE IF NOT EXISTS routes_catalog (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  origin_city VARCHAR(100) NOT NULL,
  origin_state VARCHAR(100) NOT NULL,
  origin_lat DECIMAL(10,7) NOT NULL,
  origin_lng DECIMAL(10,7) NOT NULL,
  destination_city VARCHAR(100) NOT NULL,
  destination_state VARCHAR(100) NOT NULL,
  destination_lat DECIMAL(10,7) NOT NULL,
  destination_lng DECIMAL(10,7) NOT NULL,
  distance_km DECIMAL(8,2) NOT NULL,
  estimated_transit_hours SMALLINT UNSIGNED NOT NULL,
  is_popular BOOLEAN NOT NULL DEFAULT TRUE,
  demand_level ENUM('normal','high','peak') NOT NULL DEFAULT 'normal',
  historical_trips_count INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_route_pair (origin_city, destination_city),
  INDEX idx_routes_popular (is_popular)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS pricing_rules (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  vehicle_type_id BIGINT UNSIGNED NOT NULL,
  origin_city VARCHAR(100) NULL,
  destination_city VARCHAR(100) NULL,
  base_rate DECIMAL(10,2) NOT NULL,
  per_km_rate DECIMAL(8,2) NOT NULL,
  market_min_multiplier DECIMAL(4,2) NOT NULL DEFAULT 0.90,
  market_max_multiplier DECIMAL(4,2) NOT NULL DEFAULT 1.15,
  fuel_surcharge_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  return_load_discount_percent DECIMAL(5,2) NOT NULL DEFAULT 12.00,
  part_load_multiplier DECIMAL(4,2) NOT NULL DEFAULT 0.55,
  gst_percent DECIMAL(5,2) NOT NULL DEFAULT 12.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from DATE NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pr_vehicle_type FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(id) ON DELETE CASCADE,
  INDEX idx_pr_lookup (vehicle_type_id, origin_city, destination_city, is_active)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS loads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  load_number VARCHAR(32) NOT NULL UNIQUE,
  customer_id BIGINT UNSIGNED NOT NULL,
  vehicle_type_id BIGINT UNSIGNED NOT NULL,
  booking_mode ENUM('instant','bidding','scheduled','bulk','part_load') NOT NULL DEFAULT 'bidding',
  pickup_city VARCHAR(100) NOT NULL,
  pickup_state VARCHAR(100) NULL,
  pickup_address VARCHAR(300) NOT NULL,
  pickup_lat DECIMAL(10,7) NOT NULL,
  pickup_lng DECIMAL(10,7) NOT NULL,
  drop_city VARCHAR(100) NOT NULL,
  drop_state VARCHAR(100) NULL,
  drop_address VARCHAR(300) NOT NULL,
  drop_lat DECIMAL(10,7) NOT NULL,
  drop_lng DECIMAL(10,7) NOT NULL,
  distance_km DECIMAL(8,2) NOT NULL,
  cargo_type VARCHAR(120) NOT NULL,
  cargo_weight_tonnes DECIMAL(8,2) NOT NULL,
  cargo_value DECIMAL(14,2) NULL,
  is_part_load BOOLEAN NOT NULL DEFAULT FALSE,
  is_return_load_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  bulk_lot_code VARCHAR(40) NULL,
  pickup_scheduled_at TIMESTAMP NOT NULL,
  estimated_price DECIMAL(12,2) NOT NULL,
  target_budget DECIMAL(12,2) NULL,
  special_instructions TEXT NULL,
  status ENUM('draft','open','bidding','awarded','booked','in_transit','completed','cancelled','expired') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_loads_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  CONSTRAINT fk_loads_vtype FOREIGN KEY (vehicle_type_id) REFERENCES vehicle_types(id) ON DELETE RESTRICT,
  INDEX idx_loads_marketplace (status, booking_mode, pickup_city, drop_city),
  INDEX idx_loads_customer (customer_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS load_stops (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  load_id BIGINT UNSIGNED NOT NULL,
  stop_sequence TINYINT UNSIGNED NOT NULL,
  stop_type ENUM('pickup','waypoint','drop') NOT NULL,
  city VARCHAR(100) NOT NULL,
  address VARCHAR(300) NOT NULL,
  lat DECIMAL(10,7) NOT NULL,
  lng DECIMAL(10,7) NOT NULL,
  contact_name VARCHAR(120) NULL,
  contact_phone VARCHAR(20) NULL,
  scheduled_window TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_load_stops_load FOREIGN KEY (load_id) REFERENCES loads(id) ON DELETE CASCADE,
  INDEX idx_load_stops_seq (load_id, stop_sequence)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS load_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  load_id BIGINT UNSIGNED NOT NULL,
  item_name VARCHAR(160) NOT NULL,
  hsn_code VARCHAR(20) NULL,
  packaging_type VARCHAR(60) NOT NULL DEFAULT 'pallets',
  quantity INT UNSIGNED NOT NULL DEFAULT 1,
  weight_kg DECIMAL(10,2) NOT NULL,
  volume_cft DECIMAL(10,2) NULL,
  is_fragile BOOLEAN NOT NULL DEFAULT FALSE,
  is_hazmat BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_load_items_load FOREIGN KEY (load_id) REFERENCES loads(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. COMPETITIVE BIDDING & AUCTIONS
CREATE TABLE IF NOT EXISTS auctions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  load_id BIGINT UNSIGNED NOT NULL UNIQUE,
  auction_code VARCHAR(32) NOT NULL UNIQUE,
  starting_ceiling_price DECIMAL(12,2) NOT NULL,
  reserve_price DECIMAL(12,2) NULL,
  lowest_bid_amount DECIMAL(12,2) NULL,
  winning_bid_id BIGINT UNSIGNED NULL,
  bids_count INT UNSIGNED NOT NULL DEFAULT 0,
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP NOT NULL,
  status ENUM('scheduled','live','closed','awarded','cancelled') NOT NULL DEFAULT 'live',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_auctions_load FOREIGN KEY (load_id) REFERENCES loads(id) ON DELETE CASCADE,
  INDEX idx_auctions_status_end (status, ends_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bids (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  auction_id BIGINT UNSIGNED NOT NULL,
  load_id BIGINT UNSIGNED NOT NULL,
  transporter_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NULL,
  amount DECIMAL(12,2) NOT NULL,
  transit_hours_estimate SMALLINT UNSIGNED NULL,
  notes VARCHAR(500) NULL,
  is_return_load_offer BOOLEAN NOT NULL DEFAULT FALSE,
  revision_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('active','revised','shortlisted','accepted','rejected','withdrawn') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bids_auction FOREIGN KEY (auction_id) REFERENCES auctions(id) ON DELETE CASCADE,
  CONSTRAINT fk_bids_load FOREIGN KEY (load_id) REFERENCES loads(id) ON DELETE CASCADE,
  CONSTRAINT fk_bids_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE CASCADE,
  CONSTRAINT fk_bids_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
  UNIQUE KEY uq_auction_transporter (auction_id, transporter_id),
  INDEX idx_bids_auction_amount (auction_id, amount)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bid_revisions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  bid_id BIGINT UNSIGNED NOT NULL,
  previous_amount DECIMAL(12,2) NOT NULL,
  new_amount DECIMAL(12,2) NOT NULL,
  reason VARCHAR(255) NULL,
  revised_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bid_rev_bid FOREIGN KEY (bid_id) REFERENCES bids(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. BOOKINGS, DISPATCH & LIVE GPS TRACKING
CREATE TABLE IF NOT EXISTS bookings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_number VARCHAR(32) NOT NULL UNIQUE,
  load_id BIGINT UNSIGNED NOT NULL UNIQUE,
  customer_id BIGINT UNSIGNED NOT NULL,
  transporter_id BIGINT UNSIGNED NULL,
  winning_bid_id BIGINT UNSIGNED NULL,
  booking_type ENUM('instant','bidding','scheduled','bulk','part_load') NOT NULL DEFAULT 'instant',
  base_freight_amount DECIMAL(12,2) NOT NULL,
  gst_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL,
  advance_percentage TINYINT UNSIGNED NOT NULL DEFAULT 90,
  advance_amount DECIMAL(12,2) NOT NULL,
  balance_amount DECIMAL(12,2) NOT NULL,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  payment_status ENUM('unpaid','advance_pending','advance_paid','partially_paid','fully_paid','refunded') NOT NULL DEFAULT 'advance_pending',
  status ENUM('pending_transporter','confirmed','driver_assigned','loading','in_transit','delivered','completed','cancelled','disputed') NOT NULL DEFAULT 'pending_transporter',
  confirmed_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  cancellation_reason VARCHAR(255) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bookings_load FOREIGN KEY (load_id) REFERENCES loads(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bookings_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE SET NULL,
  CONSTRAINT fk_bookings_bid FOREIGN KEY (winning_bid_id) REFERENCES bids(id) ON DELETE SET NULL,
  INDEX idx_bookings_status (status, payment_status),
  INDEX idx_bookings_customer (customer_id, created_at),
  INDEX idx_bookings_transporter (transporter_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trip_assignments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  transporter_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  driver_acceptance_status ENUM('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
  rejection_reason VARCHAR(255) NULL,
  current_stage ENUM('assigned','en_route_pickup','arrived_pickup','loading_confirmed','in_transit','arrived_drop','delivered','cancelled') NOT NULL DEFAULT 'assigned',
  accepted_at TIMESTAMP NULL,
  loading_confirmed_at TIMESTAMP NULL,
  dispatched_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  eta_minutes INT UNSIGNED NULL,
  distance_remaining_km DECIMAL(8,2) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_ta_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_ta_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ta_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_ta_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE RESTRICT,
  INDEX idx_ta_driver_status (driver_id, driver_acceptance_status, current_stage)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS trip_status_history (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  trip_assignment_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NOT NULL,
  from_stage VARCHAR(40) NULL,
  to_stage VARCHAR(40) NOT NULL,
  changed_by_user_id BIGINT UNSIGNED NULL,
  notes VARCHAR(300) NULL,
  lat DECIMAL(10,7) NULL,
  lng DECIMAL(10,7) NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tsh_ta FOREIGN KEY (trip_assignment_id) REFERENCES trip_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_tsh_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_tsh_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_tsh_booking (booking_id, recorded_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tracking_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  trip_assignment_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  mode ENUM('foreground','background') NOT NULL DEFAULT 'foreground',
  status ENUM('active','paused','completed') NOT NULL DEFAULT 'active',
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  last_ping_at TIMESTAMP NULL,
  total_points INT UNSIGNED NOT NULL DEFAULT 0,
  distance_covered_km DECIMAL(8,2) NOT NULL DEFAULT 0.00,
  CONSTRAINT fk_ts_ta FOREIGN KEY (trip_assignment_id) REFERENCES trip_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ts_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE,
  INDEX idx_ts_active (trip_assignment_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS gps_locations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tracking_session_id BIGINT UNSIGNED NULL,
  trip_assignment_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  speed_kmh DECIMAL(6,2) NULL,
  heading DECIMAL(6,2) NULL,
  accuracy_meters DECIMAL(7,2) NULL,
  altitude_meters DECIMAL(8,2) NULL,
  battery_percent TINYINT UNSIGNED NULL,
  is_background BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_gps_ts FOREIGN KEY (tracking_session_id) REFERENCES tracking_sessions(id) ON DELETE SET NULL,
  CONSTRAINT fk_gps_ta FOREIGN KEY (trip_assignment_id) REFERENCES trip_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_gps_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE,
  CONSTRAINT fk_gps_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  INDEX idx_gps_trip_time (trip_assignment_id, recorded_at)
) ENGINE=InnoDB;

-- 7. FINANCIAL LEDGER, RAZORPAY, COMMISSIONS & SETTLEMENTS
CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_reference VARCHAR(40) NOT NULL UNIQUE,
  booking_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  stage ENUM('advance','balance','full') NOT NULL,
  gateway ENUM('razorpay','bank_transfer') NOT NULL DEFAULT 'razorpay',
  razorpay_order_id VARCHAR(100) NULL UNIQUE,
  razorpay_payment_id VARCHAR(100) NULL UNIQUE,
  razorpay_signature VARCHAR(255) NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('created','authorized','captured','failed','refunded') NOT NULL DEFAULT 'created',
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_at TIMESTAMP NULL,
  failure_reason VARCHAR(255) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
  INDEX idx_payments_booking_status (booking_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_events (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT UNSIGNED NULL,
  gateway_event_id VARCHAR(120) NOT NULL UNIQUE,
  event_type VARCHAR(80) NOT NULL,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSON NOT NULL,
  processed_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pe_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
  INDEX idx_pe_event_type (event_type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS refunds (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payment_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NOT NULL,
  razorpay_refund_id VARCHAR(100) NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('pending','processed','failed') NOT NULL DEFAULT 'pending',
  initiated_by BIGINT UNSIGNED NULL,
  processed_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_refunds_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_refunds_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_refunds_user FOREIGN KEY (initiated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS commissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL UNIQUE,
  transporter_id BIGINT UNSIGNED NOT NULL,
  gross_freight_amount DECIMAL(12,2) NOT NULL,
  commission_rate_percent DECIMAL(5,2) NOT NULL,
  commission_amount DECIMAL(12,2) NOT NULL,
  gst_on_commission DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  tds_deducted DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  net_transporter_payable DECIMAL(12,2) NOT NULL,
  status ENUM('accrued','settled','reversed') NOT NULL DEFAULT 'accrued',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_commissions_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_commissions_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS settlements (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  settlement_number VARCHAR(40) NOT NULL UNIQUE,
  transporter_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NOT NULL,
  gross_payable DECIMAL(12,2) NOT NULL,
  deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  net_amount DECIMAL(12,2) NOT NULL,
  status ENUM('pending_pod','eligible','approved','paid','on_hold') NOT NULL DEFAULT 'pending_pod',
  approved_by BIGINT UNSIGNED NULL,
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_settlements_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE RESTRICT,
  CONSTRAINT fk_settlements_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_settlements_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_settlements_status (transporter_id, status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payouts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  payout_reference VARCHAR(40) NOT NULL UNIQUE,
  settlement_id BIGINT UNSIGNED NOT NULL,
  transporter_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  mode ENUM('imps','neft','rtgs','upi','razorpayx') NOT NULL DEFAULT 'imps',
  utr_number VARCHAR(64) NULL,
  status ENUM('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
  disbursed_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_payouts_settlement FOREIGN KEY (settlement_id) REFERENCES settlements(id) ON DELETE CASCADE,
  CONSTRAINT fk_payouts_transporter FOREIGN KEY (transporter_id) REFERENCES transporters(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  booking_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  sac_code VARCHAR(12) NOT NULL DEFAULT '996511',
  subtotal DECIMAL(12,2) NOT NULL,
  cgst_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  sgst_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  igst_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12,2) NOT NULL,
  status ENUM('draft','issued','paid','cancelled') NOT NULL DEFAULT 'issued',
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pdf_path VARCHAR(500) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_invoices_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_invoices_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 8. STATUTORY LOGISTICS DOCUMENTS (LR, E-WAY BILL, POD)
CREATE TABLE IF NOT EXISTS shipment_documents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  document_type ENUM('lr','eway_bill','pod','packing_list','invoice','weighbridge_slip') NOT NULL,
  title VARCHAR(160) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  storage_disk VARCHAR(32) NOT NULL DEFAULT 'public',
  uploaded_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sdoc_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_sdoc_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_sdoc_booking_type (booking_id, document_type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lorry_receipts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lr_number VARCHAR(40) NOT NULL UNIQUE,
  booking_id BIGINT UNSIGNED NOT NULL UNIQUE,
  consignor_name VARCHAR(160) NOT NULL,
  consignor_gstin VARCHAR(15) NULL,
  consignee_name VARCHAR(160) NOT NULL,
  consignee_gstin VARCHAR(15) NULL,
  vehicle_registration VARCHAR(20) NOT NULL,
  origin_city VARCHAR(100) NOT NULL,
  destination_city VARCHAR(100) NOT NULL,
  cargo_description VARCHAR(255) NOT NULL,
  weight_tonnes DECIMAL(8,2) NOT NULL,
  freight_charge DECIMAL(12,2) NOT NULL,
  payment_basis ENUM('paid','to_pay','tbb') NOT NULL DEFAULT 'paid',
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pdf_path VARCHAR(500) NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_lr_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS ewaybill_records (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  eway_bill_number VARCHAR(20) NOT NULL UNIQUE,
  generated_by_gstin VARCHAR(15) NULL,
  part_b_vehicle_number VARCHAR(20) NULL,
  invoice_value DECIMAL(14,2) NULL,
  valid_from TIMESTAMP NOT NULL,
  valid_until TIMESTAMP NOT NULL,
  status ENUM('active','extended','expired','cancelled') NOT NULL DEFAULT 'active',
  raw_payload JSON NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_eway_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS proof_of_deliveries (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL UNIQUE,
  trip_assignment_id BIGINT UNSIGNED NOT NULL,
  driver_id BIGINT UNSIGNED NOT NULL,
  receiver_name VARCHAR(140) NOT NULL,
  receiver_phone VARCHAR(20) NOT NULL,
  pod_photo_path VARCHAR(500) NOT NULL,
  signature_path VARCHAR(500) NOT NULL,
  storage_disk VARCHAR(32) NOT NULL DEFAULT 'public',
  delivered_lat DECIMAL(10,7) NULL,
  delivered_lng DECIMAL(10,7) NULL,
  damage_reported BOOLEAN NOT NULL DEFAULT FALSE,
  remarks VARCHAR(500) NULL,
  verification_status ENUM('pending','verified','disputed') NOT NULL DEFAULT 'pending',
  verified_by BIGINT UNSIGNED NULL,
  verified_at TIMESTAMP NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pod_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_pod_ta FOREIGN KEY (trip_assignment_id) REFERENCES trip_assignments(id) ON DELETE CASCADE,
  CONSTRAINT fk_pod_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE RESTRICT,
  CONSTRAINT fk_pod_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 9. NOTIFICATIONS, MESSAGING, SUPPORT, DISPUTES, REVIEWS, AUDIT & CMS
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  channel ENUM('in_app','push','sms','email') NOT NULL DEFAULT 'in_app',
  category VARCHAR(50) NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  data JSON NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user_read (user_id, read_at, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS conversations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NULL,
  subject VARCHAR(180) NOT NULL,
  created_by BIGINT UNSIGNED NOT NULL,
  status ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_conv_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_conv_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS messages (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  body TEXT NOT NULL,
  attachment_path VARCHAR(500) NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_msg_conv FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_msg_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_msg_conv_time (conversation_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS support_tickets (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ticket_number VARCHAR(32) NOT NULL UNIQUE,
  user_id BIGINT UNSIGNED NOT NULL,
  booking_id BIGINT UNSIGNED NULL,
  category ENUM('booking','payment','tracking','pod','gst_invoice','sos_emergency','general') NOT NULL DEFAULT 'general',
  priority ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  subject VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
  assigned_to BIGINT UNSIGNED NULL,
  resolution_notes TEXT NULL,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tickets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_tickets_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL,
  CONSTRAINT fk_tickets_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_tickets_status_prio (status, priority)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS disputes (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  dispute_number VARCHAR(32) NOT NULL UNIQUE,
  booking_id BIGINT UNSIGNED NOT NULL,
  raised_by_user_id BIGINT UNSIGNED NOT NULL,
  against_user_id BIGINT UNSIGNED NULL,
  dispute_type ENUM('cargo_damage','shortage','delay','freight_overcharge','pod_mismatch','cancellation_fee') NOT NULL,
  claimed_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  description TEXT NOT NULL,
  status ENUM('open','under_review','resolved_customer','resolved_transporter','settled','dismissed') NOT NULL DEFAULT 'open',
  resolution_summary TEXT NULL,
  resolved_by BIGINT UNSIGNED NULL,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_disputes_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_disputes_raiser FOREIGN KEY (raised_by_user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_disputes_against FOREIGN KEY (against_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_disputes_resolver FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  booking_id BIGINT UNSIGNED NOT NULL,
  reviewer_user_id BIGINT UNSIGNED NOT NULL,
  reviewee_user_id BIGINT UNSIGNED NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  punctuality_rating TINYINT UNSIGNED NULL,
  communication_rating TINYINT UNSIGNED NULL,
  comment VARCHAR(600) NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_booking FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_reviewer FOREIGN KEY (reviewer_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_reviewee FOREIGN KEY (reviewee_user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT UNSIGNED NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id BIGINT UNSIGNED NULL,
  old_values JSON NULL,
  new_values JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(300) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_entity (entity_type, entity_id),
  INDEX idx_audit_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cms_contents (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section_key VARCHAR(80) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(300) NULL,
  body TEXT NOT NULL,
  metadata JSON NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cms_section (section_key, is_published)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key VARCHAR(120) NOT NULL UNIQUE,
  setting_value TEXT NULL,
  value_type ENUM('string','number','boolean','json') NOT NULL DEFAULT 'string',
  description VARCHAR(255) NULL,
  updated_by BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;
