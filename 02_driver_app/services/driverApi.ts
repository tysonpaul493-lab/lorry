import { apiClient } from './apiClient';
import type { DriverProfile, DriverRequestsBundle, DriverUser, TripAssignmentRecord } from '@/types';

export const driverApi = {
  requestOtp: async (phone: string) => {
    const res = await apiClient.post('/auth/otp/request', { phone, role_hint: 'driver' });
    return res.data.data as {
      verification_id: number;
      phone: string;
      dev_otp_preview?: string;
    };
  },
  verifyOtp: async (phone: string, otp: string) => {
    const res = await apiClient.post('/auth/otp/verify', {
      phone,
      otp,
      role: 'driver',
      device_name: 'driver-expo-app',
    });
    return res.data.data as { token: string; user: DriverUser };
  },
  getMe: async (): Promise<DriverUser> => {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },
  updateFcmToken: async (fcm_token: string) => {
    await apiClient.post('/auth/fcm-token', { fcm_token });
  },
  logout: async () => {
    await apiClient.post('/auth/logout');
  },
  getProfile: async (): Promise<DriverProfile> => {
    const res = await apiClient.get('/driver/profile');
    return res.data.data;
  },
  getAssignments: async (): Promise<TripAssignmentRecord[]> => {
    const res = await apiClient.get('/driver/assignments');
    return res.data.data;
  },
  getRequestsFeed: async (): Promise<DriverRequestsBundle> => {
    const res = await apiClient.get('/driver/requests');
    return res.data.data;
  },
  claimBookingRequest: async (bookingId: number): Promise<TripAssignmentRecord> => {
    const res = await apiClient.post(`/driver/requests/${bookingId}/accept`);
    return res.data.data;
  },
  getAssignment: async (id: number): Promise<TripAssignmentRecord> => {
    const res = await apiClient.get(`/driver/assignments/${id}`);
    return res.data.data;
  },
  acceptTrip: async (id: number) => {
    const res = await apiClient.post(`/driver/assignments/${id}/accept`);
    return res.data.data;
  },
  rejectTrip: async (id: number, reason: string) => {
    const res = await apiClient.post(`/driver/assignments/${id}/reject`, { reason });
    return res.data.data;
  },
  updateStage: async (
    id: number,
    payload: { stage: string; notes?: string; lat?: number; lng?: number }
  ) => {
    const res = await apiClient.post(`/driver/assignments/${id}/status`, payload);
    return res.data.data;
  },
  startTracking: async (id: number, mode: 'foreground' | 'background') => {
    const res = await apiClient.post(`/driver/assignments/${id}/tracking/start`, { mode });
    return res.data.data;
  },
  sendGpsPing: async (
    id: number,
    coords: {
      latitude: number;
      longitude: number;
      speed_kmh: number | null;
      heading: number | null;
      accuracy_meters: number | null;
      altitude_meters: number | null;
      is_background: boolean;
      recorded_at: string;
    }
  ) => {
    const res = await apiClient.post(`/driver/assignments/${id}/gps`, coords);
    return res.data.data;
  },
  stopTracking: async (id: number) => {
    await apiClient.post(`/driver/assignments/${id}/tracking/stop`);
  },
  submitPod: async (
    id: number,
    payload: {
      receiver_name: string;
      receiver_phone: string;
      delivered_lat?: number;
      delivered_lng?: number;
      damage_reported: boolean;
      remarks?: string;
      photoUri?: string;
      signature_base64: string;
    }
  ) => {
    const form = new FormData();
    form.append('receiver_name', payload.receiver_name);
    form.append('receiver_phone', payload.receiver_phone);
    form.append('damage_reported', payload.damage_reported ? '1' : '0');
    if (payload.remarks) form.append('remarks', payload.remarks);
    if (payload.delivered_lat != null) form.append('delivered_lat', String(payload.delivered_lat));
    if (payload.delivered_lng != null) form.append('delivered_lng', String(payload.delivered_lng));
    form.append('signature_base64', payload.signature_base64);

    if (payload.photoUri) {
      form.append('pod_photo', {
        uri: payload.photoUri,
        name: `pod_${id}.jpg`,
        type: 'image/jpeg',
      } as unknown as Blob);
    }

    const res = await apiClient.post(`/driver/assignments/${id}/pod`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },
  triggerEmergencySos: async (payload: {
    booking_id?: number;
    latitude?: number;
    longitude?: number;
    message: string;
  }) => {
    const res = await apiClient.post('/driver/emergency-sos', payload);
    return res.data.data;
  },
  getNotifications: async () => {
    const res = await apiClient.get('/driver/notifications');
    return res.data.data;
  },
};
