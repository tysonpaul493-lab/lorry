import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAdminAuthStore } from './store/adminAuthStore';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { CustomersPage, DriversPage, TransportersPage, VehiclesPage } from './pages/EntitiesPages';
import { VerificationsPage } from './pages/VerificationsPage';
import { AuctionsPage, BookingsPage, LoadsPage } from './pages/MarketplaceOpsPages';
import { LiveTrackingMapPage } from './pages/LiveTrackingMapPage';
import { CommissionsPage, InvoicesPage, PaymentsPage, RefundsPage, SettlementsPage } from './pages/FinancePages';
import { CmsPage, DisputesAndTicketsPage, ReviewsPage } from './pages/SupportAndQualityPages';
import {
  AuditLogsPage,
  PricingConfigPage,
  ReportsAnalyticsPage,
  RolesPermissionsPage,
  RouteManagementPage,
  SystemSettingsPage,
} from './pages/ConfigAndSecurityPages';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function ProtectedRoutes() {
  const user = useAdminAuthStore((s) => s.user);
  const hydrated = useAdminAuthStore((s) => s.hydrated);

  if (!hydrated) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Booting Control Tower...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AdminLayout />;
}

export function App() {
  const hydrate = useAdminAuthStore((s) => s.hydrate);
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/transporters" element={<TransportersPage />} />
            <Route path="/drivers" element={<DriversPage />} />
            <Route path="/vehicles" element={<VehiclesPage />} />
            <Route path="/verifications" element={<VerificationsPage />} />
            <Route path="/loads" element={<LoadsPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/auctions" element={<AuctionsPage />} />
            <Route path="/live-map" element={<LiveTrackingMapPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/commissions" element={<CommissionsPage />} />
            <Route path="/settlements" element={<SettlementsPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/refunds" element={<RefundsPage />} />
            <Route path="/disputes" element={<DisputesAndTicketsPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/cms" element={<CmsPage />} />
            <Route path="/pricing" element={<PricingConfigPage />} />
            <Route path="/routes" element={<RouteManagementPage />} />
            <Route path="/reports" element={<ReportsAnalyticsPage />} />
            <Route path="/roles" element={<RolesPermissionsPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/settings" element={<SystemSettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
