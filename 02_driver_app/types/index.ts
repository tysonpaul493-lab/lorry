export interface DriverProfile {
  id: number;
  full_name: string;
  phone: string;
  license_number: string;
  license_expiry: string;
  availability_status: string;
  kyc_status: string;
  rating_avg: number;
  transporter?: { id: number; company_name: string };
}

export interface DriverUser {
  id: number;
  name: string;
  phone: string;
  primary_role: string;
  driver?: DriverProfile | null;
}

export interface IncomingBookingRequest {
  id: number;
  booking_number: string;
  booking_type: string;
  base_freight_amount: number;
  total_amount: number;
  status: string;
  created_at: string;
  customer?: { id: number; company_name: string };
  transporter?: { id: number; company_name: string } | null;
  load_record?: {
    load_number: string;
    pickup_city: string;
    pickup_address: string;
    drop_city: string;
    drop_address: string;
    distance_km: number;
    cargo_type: string;
    cargo_weight_tonnes: number;
    vehicle_type?: { name: string };
  };
}

export interface OpenLoadRequest {
  id: number;
  load_number: string;
  booking_mode: string;
  pickup_city: string;
  drop_city: string;
  distance_km: number;
  cargo_type: string;
  cargo_weight_tonnes: number;
  estimated_price: number;
  status: string;
  customer?: { id: number; company_name: string };
  vehicle_type?: { name: string };
}

export interface DriverRequestsBundle {
  assigned_trips: TripAssignmentRecord[];
  incoming_booking_requests: IncomingBookingRequest[];
  open_load_requests: OpenLoadRequest[];
  recent_updates: Array<{ id: number; title: string; body: string; created_at: string }>;
}

export interface TripAssignmentRecord {
  id: number;
  booking_id: number;
  driver_acceptance_status: 'pending' | 'accepted' | 'rejected';
  current_stage:
    | 'assigned'
    | 'en_route_pickup'
    | 'arrived_pickup'
    | 'loading_confirmed'
    | 'in_transit'
    | 'arrived_drop'
    | 'delivered'
    | 'cancelled';
  eta_minutes: number | null;
  distance_remaining_km: number | null;
  vehicle?: {
    id: number;
    registration_number: string;
    make_model?: string;
  };
  booking?: {
    id: number;
    booking_number: string;
    total_amount: number;
    status: string;
    customer?: {
      id: number;
      company_name: string;
      user_id: number;
    };
    load_record?: {
      load_number: string;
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
      vehicle_type?: { name: string };
    };
    lorry_receipt?: { lr_number: string; issued_at: string } | null;
    proof_of_delivery?: { id: number; receiver_name: string; verification_status: string } | null;
  };
}
