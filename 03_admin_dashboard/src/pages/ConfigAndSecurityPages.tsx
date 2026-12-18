import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { adminApi } from '../services/adminApi';
import { DataTable, StatusPill } from '../components/DataTable';
import { formatDate, formatINR } from '../utils/formatters';

export function PricingConfigPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'pricing-rules'], queryFn: adminApi.getPricingRules });
  const [baseRate, setBaseRate] = useState('14500');
  const [perKm, setPerKm] = useState('58');
  const [originCity, setOriginCity] = useState('');
  const [destCity, setDestCity] = useState('');

  const addRule = useMutation({
    mutationFn: () =>
      adminApi.createPricingRule({
        vehicle_type_id: 5,
        origin_city: originCity || null,
        destination_city: destCity || null,
        base_rate: Number(baseRate),
        per_km_rate: Number(perKm),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'pricing-rules'] }),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-bold text-[#0B1E3B]">Configure Lane / Vehicle Pricing Rule</h2>
        <div className="grid gap-3 md:grid-cols-5">
          <input value={originCity} onChange={(e) => setOriginCity(e.target.value)} placeholder="Origin (blank=global)" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          <input value={destCity} onChange={(e) => setDestCity(e.target.value)} placeholder="Destination" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          <input value={baseRate} onChange={(e) => setBaseRate(e.target.value)} placeholder="Base Rate ₹" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          <input value={perKm} onChange={(e) => setPerKm(e.target.value)} placeholder="Per Km ₹" className="h-10 rounded-lg border border-slate-300 px-3 text-sm" />
          <button type="button" onClick={() => addRule.mutate()} className="h-10 rounded-lg bg-[#FF6B00] text-xs font-bold text-white">
            Save Rule
          </button>
        </div>
      </div>

      <DataTable
        title="Active Freight Pricing Rules"
        rows={data}
        exportName="pricing-rules"
        columns={[
          { key: 'vehicle', label: 'Truck Type', render: (r) => String((r.vehicle_type as Record<string, unknown>)?.name ?? '—') },
          { key: 'lane', label: 'Lane', render: (r) => (r.origin_city ? `${r.origin_city} → ${r.destination_city}` : 'National Default') },
          { key: 'base_rate', label: 'Min Base', render: (r) => formatINR(Number(r.base_rate)) },
          { key: 'per_km_rate', label: 'Per Km', render: (r) => `₹${r.per_km_rate}` },
          { key: 'return_load_discount_percent', label: 'Return Disc %', render: (r) => `${r.return_load_discount_percent}%` },
          { key: 'gst_percent', label: 'GST %', render: (r) => `${r.gst_percent}%` },
        ]}
      />
    </div>
  );
}

export function RouteManagementPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'routes'], queryFn: adminApi.getRoutes });
  return (
    <DataTable
      title="National Freight Route Catalog"
      subtitle="Popular FR8 corridors with historical trip depth & demand tags"
      rows={data}
      exportName="routes-catalog"
      columns={[
        { key: 'origin_city', label: 'Origin' },
        { key: 'destination_city', label: 'Destination' },
        { key: 'distance_km', label: 'Distance (km)' },
        { key: 'estimated_transit_hours', label: 'Transit (hrs)' },
        { key: 'historical_trips_count', label: 'Completed Trips' },
        { key: 'demand_level', label: 'Demand', render: (r) => <StatusPill status={String(r.demand_level)} /> },
      ]}
    />
  );
}

export function ReportsAnalyticsPage() {
  const { data } = useQuery({ queryKey: ['admin', 'overview'], queryFn: adminApi.getOverview });
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E3B]">Reports & Corridor Analytics</h1>
          <p className="text-sm text-slate-500">Exportable operational and financial reconciliation datasets</p>
        </div>
        <div className="flex gap-3">
          <button type="button" onClick={() => adminApi.downloadCsvReport('bookings')} className="rounded-xl bg-[#0B1E3B] px-4 py-2 text-xs font-bold text-white">
            Export Bookings CSV
          </button>
          <button type="button" onClick={() => adminApi.downloadCsvReport('payments')} className="rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white">
            Export Razorpay Ledger CSV
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-bold text-[#0B1E3B]">Corridor Revenue Breakdown</h2>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.corridor_breakdown ?? []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="corridor" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="revenue" fill="#0B1E3B" name="Revenue (INR)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function RolesPermissionsPage() {
  const { data } = useQuery({ queryKey: ['admin', 'roles'], queryFn: adminApi.getRolesAndPermissions });
  const roles = data?.roles ?? [];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-[#0B1E3B]">User Roles & RBAC Permissions</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {roles.map((role: { id: number; name: string; slug: string; description: string; permissions: Array<{ id: number; name: string }> }) => (
          <div key={role.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B1E3B]">{role.name}</h2>
              <StatusPill status={role.slug} />
            </div>
            <p className="mt-1 text-xs text-slate-500">{role.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {role.permissions.map((p) => (
                <span key={p.id} className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700">
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'audit-logs'], queryFn: adminApi.getAuditLogs });
  return (
    <DataTable
      title="Immutable System Audit Logs"
      subtitle="Cryptographic & administrative mutation trail"
      rows={data}
      exportName="audit-logs"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'action', label: 'Action' },
        { key: 'entity_type', label: 'Entity' },
        { key: 'entity_id', label: 'Entity ID' },
        { key: 'actor', label: 'Actor', render: (r) => String((r.actor as Record<string, unknown>)?.name ?? 'System') },
        { key: 'ip_address', label: 'IP Address' },
        { key: 'created_at', label: 'Timestamp', render: (r) => formatDate(String(r.created_at)) },
      ]}
    />
  );
}

export function SystemSettingsPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.getSettings });
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const saveMutation = useMutation({
    mutationFn: () =>
      adminApi.updateSettings(
        data.map((s: { setting_key: string; setting_value: string }) => ({
          setting_key: s.setting_key,
          setting_value: drafts[s.setting_key] ?? s.setting_value,
        }))
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'settings'] }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E3B]">System Settings</h1>
          <p className="text-sm text-slate-500">Global platform commission, GST, advance split & tracking cadence</p>
        </div>
        <button
          type="button"
          onClick={() => saveMutation.mutate()}
          className="rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white"
        >
          Save All Settings
        </button>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {data.map((s: { setting_key: string; setting_value: string; description: string }) => (
          <div key={s.setting_key} className="grid items-center gap-3 border-b border-slate-100 pb-3 md:grid-cols-3">
            <div>
              <div className="text-sm font-bold text-[#0B1E3B]">{s.setting_key}</div>
              <div className="text-xs text-slate-500">{s.description}</div>
            </div>
            <input
              value={drafts[s.setting_key] ?? s.setting_value}
              onChange={(e) => setDrafts((p) => ({ ...p, [s.setting_key]: e.target.value }))}
              className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-[#0B1E3B] md:col-span-2"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
