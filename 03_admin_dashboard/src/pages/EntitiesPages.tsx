import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi';
import { DataTable, StatusPill } from '../components/DataTable';

export function CustomersPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'customers'], queryFn: () => adminApi.getCustomers() });
  return (
    <DataTable
      title="Customer Management"
      subtitle="Verified enterprise shippers & SME freight accounts"
      rows={data}
      exportName="customers"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'company_name', label: 'Company' },
        { key: 'gstin', label: 'GSTIN', render: (r) => String((r.business_profile as Record<string, unknown>)?.gstin ?? 'Pending') },
        { key: 'total_bookings', label: 'Bookings' },
        { key: 'rating_avg', label: 'Rating' },
        { key: 'kyc_status', label: 'KYC', render: (r) => <StatusPill status={String(r.kyc_status)} /> },
      ]}
    />
  );
}

export function TransportersPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'transporters'], queryFn: () => adminApi.getTransporters() });
  return (
    <DataTable
      title="Transporter Management"
      subtitle="Fleet partners, GST status, and truck counts"
      rows={data}
      exportName="transporters"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'company_name', label: 'Fleet Company' },
        { key: 'gstin', label: 'GSTIN', render: (r) => String((r.business_profile as Record<string, unknown>)?.gstin ?? 'Pending') },
        { key: 'vehicles_count', label: 'Trucks' },
        { key: 'drivers_count', label: 'Drivers' },
        { key: 'rating_avg', label: 'Rating' },
        { key: 'verification_status', label: 'Status', render: (r) => <StatusPill status={String(r.verification_status)} /> },
      ]}
    />
  );
}

export function DriversPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'drivers'], queryFn: () => adminApi.getDrivers() });
  return (
    <DataTable
      title="Driver Management"
      subtitle="Commercial license tracking & live availability"
      rows={data}
      exportName="drivers"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'full_name', label: 'Full Name' },
        { key: 'phone', label: 'Phone' },
        { key: 'license_number', label: 'DL Number' },
        { key: 'transporter', label: 'Fleet', render: (r) => String((r.transporter as Record<string, unknown>)?.company_name ?? 'Independent') },
        { key: 'availability_status', label: 'Availability', render: (r) => <StatusPill status={String(r.availability_status)} /> },
        { key: 'kyc_status', label: 'KYC', render: (r) => <StatusPill status={String(r.kyc_status)} /> },
      ]}
    />
  );
}

export function VehiclesPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'vehicles'], queryFn: () => adminApi.getVehicles() });
  return (
    <DataTable
      title="Vehicle & Fleet Management"
      subtitle="Registered container and open-body trucks"
      rows={data}
      exportName="vehicles"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'registration_number', label: 'Registration #' },
        { key: 'type', label: 'Configuration', render: (r) => String((r.vehicle_type as Record<string, unknown>)?.name ?? '—') },
        { key: 'transporter', label: 'Owner', render: (r) => String((r.transporter as Record<string, unknown>)?.company_name ?? '—') },
        { key: 'payload_capacity_tonnes', label: 'Payload (MT)' },
        { key: 'status', label: 'Operational', render: (r) => <StatusPill status={String(r.status)} /> },
        { key: 'verification_status', label: 'Verification', render: (r) => <StatusPill status={String(r.verification_status)} /> },
      ]}
    />
  );
}
