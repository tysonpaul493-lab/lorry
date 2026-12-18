import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { exportRowsToCsv } from '../utils/formatters';

export interface ColumnDef<T> {
  key: string;
  label: string;
  render?: (row: T) => React.ReactNode;
}

export function StatusPill({ status }: { status: string }) {
  const normalized = (status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700';
  if (['verified', 'active', 'completed', 'paid', 'fully_paid', 'captured', 'delivered', 'resolved', 'settled', 'eligible'].includes(normalized)) {
    cls = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  } else if (['pending', 'open', 'bidding', 'live', 'in_transit', 'advance_paid', 'pending_pod', 'under_review'].includes(normalized)) {
    cls = 'bg-orange-50 text-orange-700 border border-orange-200';
  } else if (['rejected', 'failed', 'suspended', 'blocked', 'critical', 'cancelled', 'disputed'].includes(normalized)) {
    cls = 'bg-red-50 text-red-700 border border-red-200';
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function DataTable<T extends Record<string, unknown>>({
  title,
  subtitle,
  rows,
  columns,
  exportName,
  actions,
}: {
  title: string;
  subtitle?: string;
  rows: T[];
  columns: ColumnDef<T>[];
  exportName?: string;
  actions?: React.ReactNode;
}) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
  }, [rows, search]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-lg font-bold text-[#0B1E3B]">{title}</h2>
          {subtitle ? <p className="text-xs text-slate-500">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter records..."
              className="h-9 rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 text-sm text-slate-800 focus:border-[#FF6B00] focus:outline-none"
            />
          </div>
          {exportName ? (
            <button
              type="button"
              onClick={() => exportRowsToCsv(filtered, `${exportName}.csv`)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          ) : null}
          {actions}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#0B1E3B] text-xs font-semibold uppercase tracking-wider text-slate-200">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="whitespace-nowrap px-5 py-3">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-8 text-center text-slate-400">
                  No matching records found.
                </td>
              </tr>
            ) : (
              filtered.map((row, idx) => (
                <tr key={(row.id as number | string) ?? idx} className="hover:bg-slate-50/90">
                  {columns.map((c) => (
                    <td key={c.key} className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                      {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
