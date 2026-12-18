import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi';
import { DataTable, StatusPill } from '../components/DataTable';
import { formatDate, formatINR } from '../utils/formatters';

export function LoadsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'loads'], queryFn: adminApi.getLoads, refetchInterval: 10000 });
  return (
    <DataTable
      title="Load Management"
      subtitle="All published shipper loads across Instant, Bidding, Scheduled, Bulk & Part-Load modes"
      rows={data}
      exportName="loads"
      columns={[
        { key: 'load_number', label: 'Load #' },
        { key: 'route', label: 'Corridor', render: (r) => `${r.pickup_city} → ${r.drop_city}` },
        { key: 'booking_mode', label: 'Mode', render: (r) => <StatusPill status={String(r.booking_mode)} /> },
        { key: 'cargo_weight_tonnes', label: 'Weight (MT)' },
        { key: 'estimated_price', label: 'Est. Rate', render: (r) => formatINR(Number(r.estimated_price)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}

export function BookingsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'bookings'], queryFn: adminApi.getBookings, refetchInterval: 10000 });
  return (
    <DataTable
      title="Booking Management"
      subtitle="End-to-end FTL trip lifecycle, payment split & fleet dispatch"
      rows={data}
      exportName="bookings"
      columns={[
        { key: 'booking_number', label: 'Booking #' },
        { key: 'customer', label: 'Customer', render: (r) => String((r.customer as Record<string, unknown>)?.company_name ?? '—') },
        { key: 'transporter', label: 'Transporter', render: (r) => String((r.transporter as Record<string, unknown>)?.company_name ?? 'Pending') },
        { key: 'total_amount', label: 'Total', render: (r) => formatINR(Number(r.total_amount)) },
        { key: 'paid_amount', label: 'Paid', render: (r) => formatINR(Number(r.paid_amount)) },
        { key: 'payment_status', label: 'Payment', render: (r) => <StatusPill status={String(r.payment_status)} /> },
        { key: 'status', label: 'Trip Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}

export function AuctionsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'auctions'], queryFn: adminApi.getAuctions });
  return (
    <DataTable
      title="Auction Management"
      subtitle="Reverse freight auctions, live bid counts & lowest quotations"
      rows={data}
      exportName="auctions"
      columns={[
        { key: 'auction_code', label: 'Auction Code' },
        { key: 'load', label: 'Load #', render: (r) => String((r.load_record as Record<string, unknown>)?.load_number ?? '—') },
        { key: 'starting_ceiling_price', label: 'Ceiling', render: (r) => formatINR(Number(r.starting_ceiling_price)) },
        { key: 'lowest_bid_amount', label: 'Lowest Bid', render: (r) => (r.lowest_bid_amount ? formatINR(Number(r.lowest_bid_amount)) : 'No bids') },
        { key: 'bids_count', label: 'Bids' },
        { key: 'ends_at', label: 'Closes At', render: (r) => formatDate(String(r.ends_at)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}
