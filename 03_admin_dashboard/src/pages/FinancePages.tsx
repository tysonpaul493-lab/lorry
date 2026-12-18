import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi';
import { DataTable, StatusPill } from '../components/DataTable';
import { formatDate, formatINR } from '../utils/formatters';

export function PaymentsPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'payments'], queryFn: adminApi.getPayments });
  const refundMutation = useMutation({
    mutationFn: ({ id, amount }: { id: number; amount: number }) =>
      adminApi.issueRefund(id, { amount, reason: 'Admin initiated refund' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });

  return (
    <DataTable
      title="Razorpay Payment Management"
      subtitle="Server-verified advance & balance payments"
      rows={data}
      exportName="payments"
      columns={[
        { key: 'payment_reference', label: 'Reference' },
        { key: 'booking', label: 'Booking #', render: (r) => String((r.booking as Record<string, unknown>)?.booking_number ?? '—') },
        { key: 'stage', label: 'Stage' },
        { key: 'razorpay_order_id', label: 'Order ID' },
        { key: 'amount', label: 'Amount', render: (r) => formatINR(Number(r.amount)) },
        { key: 'signature_verified', label: 'HMAC Verified', render: (r) => <StatusPill status={r.signature_verified ? 'verified' : 'pending'} /> },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
        {
          key: 'action',
          label: 'Action',
          render: (r) =>
            r.status === 'captured' ? (
              <button
                type="button"
                onClick={() => refundMutation.mutate({ id: Number(r.id), amount: Number(r.amount) })}
                className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Issue Refund
              </button>
            ) : (
              '—'
            ),
        },
      ]}
    />
  );
}

export function CommissionsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'commissions'], queryFn: adminApi.getCommissions });
  return (
    <DataTable
      title="Platform Commission Ledger"
      subtitle="Per-trip commission accruals and net transporter payable"
      rows={data}
      exportName="commissions"
      columns={[
        { key: 'booking', label: 'Booking #', render: (r) => String((r.booking as Record<string, unknown>)?.booking_number ?? '—') },
        { key: 'transporter', label: 'Transporter', render: (r) => String((r.transporter as Record<string, unknown>)?.company_name ?? '—') },
        { key: 'gross_freight_amount', label: 'Gross Freight', render: (r) => formatINR(Number(r.gross_freight_amount)) },
        { key: 'commission_rate_percent', label: 'Rate %', render: (r) => `${r.commission_rate_percent}%` },
        { key: 'commission_amount', label: 'Commission', render: (r) => formatINR(Number(r.commission_amount)) },
        { key: 'net_transporter_payable', label: 'Net Payable', render: (r) => formatINR(Number(r.net_transporter_payable)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}

export function SettlementsPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'settlements'], queryFn: adminApi.getSettlements });
  const [utr, setUtr] = useState('IMPS' + Date.now().toString().slice(-8));

  const disburseMutation = useMutation({
    mutationFn: (id: number) => adminApi.disburseSettlement(id, { mode: 'imps', utr_number: utr }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin'] }),
  });

  return (
    <DataTable
      title="Transporter Settlement & Payouts"
      subtitle="Release transporter settlements after e-POD verification"
      rows={data}
      exportName="settlements"
      actions={
        <input
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          placeholder="UTR Reference"
          className="h-9 rounded-lg border border-slate-300 px-3 text-xs"
        />
      }
      columns={[
        { key: 'settlement_number', label: 'Settlement #' },
        { key: 'transporter', label: 'Transporter', render: (r) => String((r.transporter as Record<string, unknown>)?.company_name ?? '—') },
        { key: 'net_amount', label: 'Net Payout', render: (r) => formatINR(Number(r.net_amount)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
        {
          key: 'disburse',
          label: 'Disbursement',
          render: (r) =>
            r.status === 'eligible' || r.status === 'approved' ? (
              <button
                type="button"
                onClick={() => disburseMutation.mutate(Number(r.id))}
                className="rounded-lg bg-[#FF6B00] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#EA580C]"
              >
                Disburse Payout
              </button>
            ) : (
              '—'
            ),
        },
      ]}
    />
  );
}

export function InvoicesPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'invoices'], queryFn: adminApi.getInvoices });
  return (
    <DataTable
      title="GST Tax Invoices (SAC 996511)"
      subtitle="Issued shipper freight tax invoices with CGST/SGST breakdown"
      rows={data}
      exportName="invoices"
      columns={[
        { key: 'invoice_number', label: 'Invoice #' },
        { key: 'customer', label: 'Customer', render: (r) => String((r.customer as Record<string, unknown>)?.company_name ?? '—') },
        { key: 'subtotal', label: 'Taxable', render: (r) => formatINR(Number(r.subtotal)) },
        { key: 'cgst_amount', label: 'CGST', render: (r) => formatINR(Number(r.cgst_amount)) },
        { key: 'sgst_amount', label: 'SGST', render: (r) => formatINR(Number(r.sgst_amount)) },
        { key: 'total_amount', label: 'Total', render: (r) => formatINR(Number(r.total_amount)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}

export function RefundsPage() {
  const { data = [] } = useQuery({ queryKey: ['admin', 'refunds'], queryFn: adminApi.getRefunds });
  return (
    <DataTable
      title="Refund Management"
      subtitle="Razorpay gateway refunds & audit history"
      rows={data}
      exportName="refunds"
      columns={[
        { key: 'razorpay_refund_id', label: 'Razorpay Refund ID' },
        { key: 'booking', label: 'Booking #', render: (r) => String((r.booking as Record<string, unknown>)?.booking_number ?? '—') },
        { key: 'amount', label: 'Amount', render: (r) => formatINR(Number(r.amount)) },
        { key: 'reason', label: 'Reason' },
        { key: 'processed_at', label: 'Processed', render: (r) => formatDate(String(r.processed_at)) },
        { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
      ]}
    />
  );
}
