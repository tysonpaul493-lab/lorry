import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi';
import { DataTable, StatusPill } from '../components/DataTable';
import { formatINR } from '../utils/formatters';

export function DisputesAndTicketsPage() {
  const qc = useQueryClient();
  const { data: tickets = [] } = useQuery({ queryKey: ['admin', 'tickets'], queryFn: adminApi.getTickets });
  const { data: disputes = [] } = useQuery({ queryKey: ['admin', 'disputes'], queryFn: adminApi.getDisputes });

  const resolveTicket = useMutation({
    mutationFn: (id: number) => adminApi.updateTicket(id, { status: 'resolved', resolution_notes: 'Resolved by control tower' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'tickets'] }),
  });

  const resolveDispute = useMutation({
    mutationFn: (id: number) => adminApi.resolveDispute(id, { status: 'settled', resolution_summary: 'Settled after POD audit' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'disputes'] }),
  });

  return (
    <div className="space-y-6">
      <DataTable
        title="Support Tickets & SOS Alerts"
        subtitle="Customer, transporter & driver SOS emergency escalations"
        rows={tickets}
        exportName="support-tickets"
        columns={[
          { key: 'ticket_number', label: 'Ticket #' },
          { key: 'category', label: 'Category' },
          { key: 'priority', label: 'Priority', render: (r) => <StatusPill status={String(r.priority)} /> },
          { key: 'subject', label: 'Subject' },
          { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
          {
            key: 'action',
            label: 'Resolve',
            render: (r) =>
              r.status !== 'resolved' ? (
                <button
                  type="button"
                  onClick={() => resolveTicket.mutate(Number(r.id))}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Mark Resolved
                </button>
              ) : (
                'Done'
              ),
          },
        ]}
      />

      <DataTable
        title="Freight & POD Disputes"
        subtitle="Claimed cargo damage, delay & billing disputes"
        rows={disputes}
        exportName="disputes"
        columns={[
          { key: 'dispute_number', label: 'Dispute #' },
          { key: 'dispute_type', label: 'Type' },
          { key: 'claimed_amount', label: 'Claimed', render: (r) => formatINR(Number(r.claimed_amount)) },
          { key: 'status', label: 'Status', render: (r) => <StatusPill status={String(r.status)} /> },
          {
            key: 'action',
            label: 'Action',
            render: (r) =>
              r.status !== 'settled' ? (
                <button
                  type="button"
                  onClick={() => resolveDispute.mutate(Number(r.id))}
                  className="rounded-lg bg-[#0B1E3B] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Settle
                </button>
              ) : (
                'Settled'
              ),
          },
        ]}
      />
    </div>
  );
}

export function ReviewsPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'reviews'], queryFn: adminApi.getReviews });
  const toggle = useMutation({
    mutationFn: (id: number) => adminApi.toggleReview(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'reviews'] }),
  });

  return (
    <DataTable
      title="Ratings & Reviews Moderation"
      subtitle="Customer and transporter post-trip quality feedback"
      rows={data}
      exportName="reviews"
      columns={[
        { key: 'id', label: 'ID' },
        { key: 'booking', label: 'Booking', render: (r) => String((r.booking as Record<string, unknown>)?.booking_number ?? '—') },
        { key: 'rating', label: 'Stars', render: (r) => `★ ${r.rating}/5` },
        { key: 'comment', label: 'Comment' },
        { key: 'is_published', label: 'Visibility', render: (r) => <StatusPill status={r.is_published ? 'active' : 'suspended'} /> },
        {
          key: 'toggle',
          label: 'Moderation',
          render: (r) => (
            <button
              type="button"
              onClick={() => toggle.mutate(Number(r.id))}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              {r.is_published ? 'Hide' : 'Publish'}
            </button>
          ),
        },
      ]}
    />
  );
}

export function CmsPage() {
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ['admin', 'cms'], queryFn: adminApi.getCms });
  const [sectionKey, setSectionKey] = useState('faq');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const saveCms = useMutation({
    mutationFn: () => adminApi.upsertCms({ section_key: sectionKey, title, body, is_published: true }),
    onSuccess: () => {
      setTitle('');
      setBody('');
      qc.invalidateQueries({ queryKey: ['admin', 'cms'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-bold text-[#0B1E3B]">Add Public FR8 Storefront CMS Block</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <select value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} className="h-10 rounded-lg border border-slate-300 px-3 text-sm">
            <option value="faq">FAQ</option>
            <option value="benefit">Service Benefit</option>
            <option value="compliance">LR / E-Way / POD Guide</option>
            <option value="testimonial">Testimonial</option>
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="h-10 rounded-lg border border-slate-300 px-3 text-sm md:col-span-2" />
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Content copy..." rows={3} className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-sm" />
        <button type="button" onClick={() => saveCms.mutate()} className="mt-3 rounded-xl bg-[#FF6B00] px-4 py-2 text-xs font-bold text-white">
          Publish CMS Content
        </button>
      </div>

      <DataTable
        title="Published Public Storefront Content"
        rows={data}
        columns={[
          { key: 'section_key', label: 'Section' },
          { key: 'title', label: 'Title' },
          { key: 'body', label: 'Content' },
          { key: 'is_published', label: 'Status', render: (r) => <StatusPill status={r.is_published ? 'active' : 'draft'} /> },
        ]}
      />
    </div>
  );
}
