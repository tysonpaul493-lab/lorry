import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi } from '../services/adminApi';
import { formatINR } from '../utils/formatters';
import { StatusPill } from '../components/DataTable';

export function OverviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: adminApi.getOverview,
    refetchInterval: 10000,
  });

  if (isLoading || !data) {
    return <div className="p-6 text-sm text-slate-500">Loading telemetry overview...</div>;
  }

  const kpis = [
    { label: 'Active Bookings', value: data.kpis.active_bookings, accent: 'text-[#0B1E3B]' },
    { label: 'In-Transit Trips', value: data.kpis.in_transit_trips, accent: 'text-[#FF6B00]' },
    { label: 'Live Auctions', value: data.kpis.live_auctions, accent: 'text-[#0B1E3B]' },
    { label: 'Gross Freight MTD', value: formatINR(data.kpis.gross_freight_mtd), accent: 'text-emerald-600' },
    { label: 'Platform Commission', value: formatINR(data.kpis.platform_commission_mtd), accent: 'text-[#FF6B00]' },
    { label: 'Pending Verifications', value: data.kpis.pending_verifications, accent: 'text-amber-600' },
    { label: 'Open Loads', value: data.kpis.open_loads, accent: 'text-[#0B1E3B]' },
    { label: 'Open Tickets/SOS', value: data.kpis.open_disputes_and_tickets, accent: 'text-red-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E3B]">Control Tower Overview</h1>
          <p className="text-sm text-slate-500">Live marketplace liquidity, corridor volume, and financial yield</p>
        </div>
        <button
          type="button"
          onClick={() => adminApi.downloadCsvReport('bookings')}
          className="rounded-xl bg-[#0B1E3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#142D54]"
        >
          Download Bookings CSV
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.label}</div>
            <div className={`mt-2 text-2xl font-bold tabular-nums ${k.accent}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-4 text-base font-bold text-[#0B1E3B]">Gross Freight & Commission Trend</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenue_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="gross_freight" stroke="#0B1E3B" fill="#E6EEF8" name="Gross Freight" />
                <Area type="monotone" dataKey="commission" stroke="#FF6B00" fill="#FFF1E6" name="Commission" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-[#0B1E3B]">Top Corridors</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.corridor_breakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="corridor" width={120} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="trips" fill="#FF6B00" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-[#0B1E3B]">Booking Lifecycle Distribution</h2>
          <div className="space-y-2">
            {data.status_distribution.map((row) => (
              <div key={row.status} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5">
                <StatusPill status={row.status} />
                <span className="text-sm font-bold text-[#0B1E3B] tabular-nums">{row.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-[#0B1E3B]">Recent Operations & SOS Alerts</h2>
          {data.recent_alerts.length === 0 ? (
            <p className="text-sm text-slate-400">All corridors operating normally. No open alerts.</p>
          ) : (
            <div className="space-y-2">
              {data.recent_alerts.map((a) => (
                <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5">
                  <div>
                    <div className="text-sm font-semibold text-[#0B1E3B]">{a.title}</div>
                    <div className="text-xs text-slate-500">{a.type}</div>
                  </div>
                  <StatusPill status={a.severity} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
