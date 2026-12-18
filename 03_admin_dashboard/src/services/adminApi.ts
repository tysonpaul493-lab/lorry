import { API_BASE_URL, apiClient, getAdminToken } from './apiClient';
import type { AdminOverviewData, AuthUser, LiveTripPoint } from '../types';

export const adminApi = {
  login: async (email: string, password: string): Promise<{ token: string; user: AuthUser }> => {
    const res = await apiClient.post('/auth/admin/login', { email, password });
    return res.data.data;
  },
  me: async (): Promise<AuthUser> => {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },
  logout: async () => {
    await apiClient.post('/auth/logout');
  },
  getOverview: async (): Promise<AdminOverviewData> => {
    const res = await apiClient.get('/admin/overview');
    return res.data.data;
  },
  getCustomers: async (search?: string) => (await apiClient.get('/admin/customers', { params: { search } })).data.data,
  getTransporters: async (search?: string) => (await apiClient.get('/admin/transporters', { params: { search } })).data.data,
  getDrivers: async (search?: string) => (await apiClient.get('/admin/drivers', { params: { search } })).data.data,
  getVehicles: async (search?: string) => (await apiClient.get('/admin/vehicles', { params: { search } })).data.data,
  getPendingVerifications: async () => (await apiClient.get('/admin/verifications')).data.data,
  decideVerification: async (payload: {
    entity_type: string;
    entity_id: number;
    decision: 'verified' | 'rejected';
    reason?: string;
  }) => (await apiClient.post('/admin/verifications/decide', payload)).data,
  getLoads: async () => (await apiClient.get('/admin/loads')).data.data,
  getBookings: async () => (await apiClient.get('/admin/bookings')).data.data,
  getAuctions: async () => (await apiClient.get('/admin/auctions')).data.data,
  getLiveTracking: async (): Promise<LiveTripPoint[]> => (await apiClient.get('/admin/tracking/live')).data.data,
  getPayments: async () => (await apiClient.get('/admin/payments')).data.data,
  getCommissions: async () => (await apiClient.get('/admin/commissions')).data.data,
  getSettlements: async () => (await apiClient.get('/admin/settlements')).data.data,
  disburseSettlement: async (id: number, payload: { mode: string; utr_number: string }) =>
    (await apiClient.post(`/admin/settlements/${id}/disburse`, payload)).data,
  getInvoices: async () => (await apiClient.get('/admin/invoices')).data.data,
  getRefunds: async () => (await apiClient.get('/admin/refunds')).data.data,
  issueRefund: async (paymentId: number, payload: { amount: number; reason: string }) =>
    (await apiClient.post(`/admin/payments/${paymentId}/refund`, payload)).data,
  getTickets: async () => (await apiClient.get('/admin/tickets')).data.data,
  updateTicket: async (id: number, payload: { status: string; resolution_notes?: string }) =>
    (await apiClient.patch(`/admin/tickets/${id}`, payload)).data,
  getDisputes: async () => (await apiClient.get('/admin/disputes')).data.data,
  resolveDispute: async (id: number, payload: { status: string; resolution_summary: string }) =>
    (await apiClient.patch(`/admin/disputes/${id}`, payload)).data,
  getReviews: async () => (await apiClient.get('/admin/reviews')).data.data,
  toggleReview: async (id: number) => (await apiClient.patch(`/admin/reviews/${id}/toggle`)).data,
  getCms: async () => (await apiClient.get('/admin/cms')).data.data,
  upsertCms: async (payload: Record<string, unknown>) => (await apiClient.post('/admin/cms', payload)).data,
  getPricingRules: async () => (await apiClient.get('/admin/pricing-rules')).data.data,
  createPricingRule: async (payload: Record<string, unknown>) => (await apiClient.post('/admin/pricing-rules', payload)).data,
  getRoutes: async () => (await apiClient.get('/admin/routes')).data.data,
  createRoute: async (payload: Record<string, unknown>) => (await apiClient.post('/admin/routes', payload)).data,
  getRolesAndPermissions: async () => (await apiClient.get('/admin/roles')).data.data,
  syncRolePermissions: async (roleId: number, permission_ids: number[]) =>
    (await apiClient.put(`/admin/roles/${roleId}/permissions`, { permission_ids })).data,
  getAuditLogs: async () => (await apiClient.get('/admin/audit-logs')).data.data,
  getSettings: async () => (await apiClient.get('/admin/settings')).data.data,
  updateSettings: async (settings: Array<{ setting_key: string; setting_value: string }>) =>
    (await apiClient.put('/admin/settings', { settings })).data,
  downloadCsvReport: async (type: 'bookings' | 'payments') => {
    const token = getAdminToken();
    const res = await fetch(`${API_BASE_URL}/admin/reports/export?type=${type}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fr8pulse-${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
