export type UserRole =
  | 'admin'
  | 'ops_manager'
  | 'finance_admin'
  | 'customer'
  | 'transporter'
  | 'driver';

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
}

export interface PaginatedResponse<T> {
  data: T[];
  meta?: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
}

export interface AdminOverviewData {
  kpis: {
    active_bookings: number;
    in_transit_trips: number;
    open_loads: number;
    live_auctions: number;
    gross_freight_mtd: number;
    platform_commission_mtd: number;
    pending_verifications: number;
    open_disputes_and_tickets: number;
  };
  revenue_series: Array<{
    date: string;
    gross_freight: number;
    commission: number;
    bookings: number;
  }>;
  corridor_breakdown: Array<{
    corridor: string;
    trips: number;
    revenue: number;
  }>;
  status_distribution: Array<{
    status: string;
    count: number;
  }>;
  recent_alerts: Array<{
    id: number;
    type: string;
    title: string;
    severity: 'info' | 'warning' | 'critical';
    created_at: string;
  }>;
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
}

export interface LiveTripPoint {
  trip_assignment_id: number;
  booking_number: string;
  vehicle_registration: string;
  vehicle_type: string;
  driver_name: string;
  driver_phone: string;
  transporter_name: string;
  origin_city: string;
  destination_city: string;
  current_stage: string;
  latitude: number;
  longitude: number;
  speed_kmh: number | null;
  heading: number | null;
  eta_minutes: number | null;
  recorded_at: string | null;
}
