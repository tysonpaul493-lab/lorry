export type UserRole = 'customer' | 'transporter' | 'driver' | 'admin' | 'ops_manager' | 'finance_admin';

export interface AuthUser {
  id: number;
  uuid: string;
  name: string;
  email: string | null;
  phone: string | null;
  primary_role: UserRole;
  status: string;
  roles: string[];
  permissions: string[];
  business_profile?: BusinessProfile | null;
  customer?: CustomerProfile | null;
  transporter?: TransporterProfile | null;
}

export interface BusinessProfile {
  id: number;
  legal_name: string;
  trade_name: string | null;
  gstin: string | null;
  pan: string | null;
  business_type: string;
  address_line1: string;
  city: string;
  state: string;
  pincode: string;
  gst_verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
}

export interface CustomerProfile {
  id: number;
  company_name: string;
  payment_terms: string;
  total_bookings: number;
  rating_avg: number;
  kyc_status: string;
}

export interface TransporterProfile {
  id: number;
  company_name: string;
  fleet_size: number;
  rating_avg: number;
  total_completed_trips: number;
  verification_status: string;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  upi_id: string | null;
}

export interface VehicleType {
  id: number;
  code: string;
  name: string;
  category: 'container' | 'open' | 'trailer' | 'reefer' | 'lcv';
  length_ft: number;
  width_ft: number;
  height_ft: number;
  payload_min_tonnes: number;
  payload_max_tonnes: number;
  tyre_count: number;
  base_rate_per_km: number;
  minimum_charge: number;
  suitable_goods: string[];
  image_key?: string;
}

export interface PopularRoute {
  id: number;
  origin_city: string;
  origin_state: string;
  destination_city: string;
  destination_state: string;
  distance_km: number;
  estimated_transit_hours: number;
  demand_level: 'normal' | 'high' | 'peak';
  historical_trips_count: number;
  sample_32ft_mxl_pricing?: FreightQuoteResult['pricing'] | null;
}

export interface LocationCandidate {
  city: string;
  state: string;
  lat: number;
  lng: number;
  label: string;
}

export interface FreightQuoteResult {
  vehicle_type: {
    id: number;
    code: string;
    name: string;
    category: string;
    dimensions: string;
    payload_range_tonnes: string;
  };
  route: {
    origin_city: string;
    destination_city: string;
    origin_lat: number;
    origin_lng: number;
    destination_lat: number;
    destination_lng: number;
    distance_km: number;
    estimated_transit_hours: number;
    historical_trips_count: number;
    source: string;
  };
  pricing: {
    currency: string;
    median_freight: number;
    market_range_min: number;
    market_range_max: number;
    per_km_effective: number;
    gst_percent: number;
    gst_amount: number;
    total_payable: number;
    advance_percentage: number;
    advance_amount: number;
    balance_amount: number;
    is_part_load: boolean;
    is_return_load: boolean;
  };
  past_lane_rates: Array<{
    booking_number: string;
    freight_amount: number;
    date: string;
  }>;
}

export interface LoadRecord {
  id: number;
  load_number: string;
  vehicle_type_id: number;
  booking_mode: 'instant' | 'bidding' | 'scheduled' | 'bulk' | 'part_load';
  pickup_city: string;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  drop_city: string;
  drop_address: string;
  drop_lat: number;
  drop_lng: number;
  distance_km: number;
  cargo_type: string;
  cargo_weight_tonnes: number;
  is_part_load: boolean;
  is_return_load_eligible: boolean;
  pickup_scheduled_at: string;
  estimated_price: number;
  target_budget: number | null;
  status: string;
  vehicle_type?: VehicleType;
  auction?: AuctionRecord | null;
  booking?: BookingRecord | null;
}

export interface AuctionRecord {
  id: number;
  auction_code: string;
  starting_ceiling_price: number;
  lowest_bid_amount: number | null;
  bids_count: number;
  ends_at: string;
  status: string;
  bids?: BidRecord[];
}

export interface BidRecord {
  id: number;
  auction_id: number;
  load_id: number;
  transporter_id: number;
  amount: number;
  transit_hours_estimate: number | null;
  notes: string | null;
  is_return_load_offer: boolean;
  revision_count: number;
  status: string;
  transporter?: TransporterProfile;
  vehicle?: { id: number; registration_number: string; make_model?: string };
}

export interface BookingRecord {
  id: number;
  booking_number: string;
  booking_type: string;
  base_freight_amount: number;
  gst_amount: number;
  total_amount: number;
  advance_percentage: number;
  advance_amount: number;
  balance_amount: number;
  paid_amount: number;
  payment_status: string;
  status: string;
  load_record?: LoadRecord;
  transporter?: TransporterProfile | null;
  active_assignment?: {
    id: number;
    current_stage: string;
    driver_acceptance_status: string;
    eta_minutes: number | null;
    distance_remaining_km: number | null;
    driver?: { id: number; full_name: string; phone: string; rating_avg: number };
    vehicle?: { id: number; registration_number: string; make_model?: string };
    latest_gps_location?: { latitude: number; longitude: number; speed_kmh: number | null; recorded_at: string } | null;
  } | null;
  lorry_receipt?: { lr_number: string; issued_at: string } | null;
  proof_of_delivery?: { id: number; receiver_name: string; verification_status: string; submitted_at: string } | null;
}
