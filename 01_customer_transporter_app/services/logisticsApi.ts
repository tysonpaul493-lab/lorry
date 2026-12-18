import { apiClient } from './apiClient';
import type {
  AuthUser,
  BidRecord,
  BookingRecord,
  FreightQuoteResult,
  LoadRecord,
  LocationCandidate,
  PopularRoute,
  VehicleType,
} from '@/types';

export const logisticsApi = {
  // Public FR8 Discovery & Freight Rate Engine
  getVehicleTypes: async (): Promise<VehicleType[]> => {
    const res = await apiClient.get('/public/catalog/vehicle-types');
    return res.data.data;
  },
  getPopularRoutes: async (): Promise<PopularRoute[]> => {
    const res = await apiClient.get('/public/routes/popular');
    return res.data.data;
  },
  searchLocations: async (q: string): Promise<LocationCandidate[]> => {
    const res = await apiClient.get('/public/locations/search', { params: { q } });
    return res.data.data;
  },
  calculateFreight: async (payload: {
    origin_city: string;
    destination_city: string;
    vehicle_type_id: number;
    is_part_load?: boolean;
    is_return_load?: boolean;
  }): Promise<FreightQuoteResult> => {
    const res = await apiClient.post('/public/freight-calculator', payload);
    return res.data.data;
  },
  getCmsContent: async () => {
    const res = await apiClient.get('/public/cms');
    return res.data.data;
  },

  // Auth & Business Onboarding
  requestOtp: async (phone: string, role_hint: 'customer' | 'transporter') => {
    const res = await apiClient.post('/auth/otp/request', { phone, role_hint });
    return res.data.data as {
      verification_id: number;
      phone: string;
      expires_in_seconds: number;
      dev_otp_preview?: string;
    };
  },
  verifyOtp: async (payload: {
    phone: string;
    otp: string;
    role: 'customer' | 'transporter';
    name?: string;
  }): Promise<{ token: string; user: AuthUser }> => {
    const res = await apiClient.post('/auth/otp/verify', {
      ...payload,
      device_name: 'customer-transporter-expo',
    });
    return res.data.data;
  },
  getMe: async (): Promise<AuthUser> => {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },
  registerBusiness: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/auth/register-business', payload);
    return res.data.data;
  },
  logout: async () => {
    await apiClient.post('/auth/logout');
  },

  // Customer APIs
  getCustomerLoads: async (): Promise<LoadRecord[]> => {
    const res = await apiClient.get('/customer/loads');
    return res.data.data;
  },
  createCustomerLoad: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/customer/loads', payload);
    return res.data.data;
  },
  getCustomerLoadDetail: async (id: number): Promise<LoadRecord> => {
    const res = await apiClient.get(`/customer/loads/${id}`);
    return res.data.data;
  },
  getLoadBids: async (loadId: number): Promise<BidRecord[]> => {
    const res = await apiClient.get(`/customer/loads/${loadId}/bids`);
    return res.data.data;
  },
  acceptBid: async (bidId: number): Promise<BookingRecord> => {
    const res = await apiClient.post(`/customer/bids/${bidId}/accept`);
    return res.data.data;
  },
  getCustomerBookings: async (): Promise<BookingRecord[]> => {
    const res = await apiClient.get('/customer/bookings');
    return res.data.data;
  },
  getCustomerBookingDetail: async (id: number) => {
    const res = await apiClient.get(`/customer/bookings/${id}`);
    return res.data.data;
  },
  getCustomerTracking: async (bookingId: number) => {
    const res = await apiClient.get(`/customer/bookings/${bookingId}/tracking`);
    return res.data.data;
  },
  createRazorpayOrder: async (booking_id: number, stage: 'advance' | 'balance' | 'full') => {
    const res = await apiClient.post('/customer/payments/razorpay/order', { booking_id, stage });
    return res.data.data;
  },
  verifyRazorpayPayment: async (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => {
    const res = await apiClient.post('/customer/payments/razorpay/verify', payload);
    return res.data.data;
  },
  getCustomerInvoices: async () => {
    const res = await apiClient.get('/customer/invoices');
    return res.data.data;
  },
  getCustomerNotifications: async () => {
    const res = await apiClient.get('/customer/notifications');
    return res.data.data;
  },
  getCustomerTickets: async () => {
    const res = await apiClient.get('/customer/support-tickets');
    return res.data.data;
  },
  createCustomerTicket: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/customer/support-tickets', payload);
    return res.data.data;
  },
  submitReview: async (bookingId: number, payload: { rating: number; comment?: string }) => {
    const res = await apiClient.post(`/customer/bookings/${bookingId}/reviews`, payload);
    return res.data.data;
  },

  // Transporter APIs
  getMarketplaceLoads: async (filters?: {
    origin_city?: string;
    drop_city?: string;
    part_load_only?: boolean;
    return_load_only?: boolean;
  }) => {
    const res = await apiClient.get('/transporter/marketplace/loads', { params: filters });
    return res.data as {
      data: LoadRecord[];
      instant_bookings_available: BookingRecord[];
    };
  },
  submitBid: async (auctionId: number, payload: Record<string, unknown>) => {
    const res = await apiClient.post(`/transporter/auctions/${auctionId}/bids`, payload);
    return res.data.data;
  },
  getTransporterBids: async (): Promise<BidRecord[]> => {
    const res = await apiClient.get('/transporter/bids');
    return res.data.data;
  },
  getTransporterVehicles: async () => {
    const res = await apiClient.get('/transporter/vehicles');
    return res.data.data;
  },
  addTransporterVehicle: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/transporter/vehicles', payload);
    return res.data.data;
  },
  getTransporterDrivers: async () => {
    const res = await apiClient.get('/transporter/drivers');
    return res.data.data;
  },
  addTransporterDriver: async (payload: Record<string, unknown>) => {
    const res = await apiClient.post('/transporter/drivers', payload);
    return res.data.data;
  },
  getTransporterBookings: async (): Promise<BookingRecord[]> => {
    const res = await apiClient.get('/transporter/bookings');
    return res.data.data;
  },
  acceptInstantBooking: async (bookingId: number) => {
    const res = await apiClient.post(`/transporter/bookings/${bookingId}/accept`);
    return res.data.data;
  },
  assignTrip: async (bookingId: number, payload: { vehicle_id: number; driver_id: number }) => {
    const res = await apiClient.post(`/transporter/bookings/${bookingId}/assign`, payload);
    return res.data.data;
  },
  getTransporterEarnings: async () => {
    const res = await apiClient.get('/transporter/earnings');
    return res.data.data;
  },
};
