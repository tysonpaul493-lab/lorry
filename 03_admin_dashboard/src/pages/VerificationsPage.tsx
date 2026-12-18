import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../services/adminApi';

export function VerificationsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['admin', 'verifications'],
    queryFn: adminApi.getPendingVerifications,
  });

  const decideMutation = useMutation({
    mutationFn: adminApi.decideVerification,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'verifications'] }),
  });

  const sections = [
    {
      title: 'Business GST Profiles',
      type: 'business_profile',
      items: (data?.business_profiles ?? []).map((b: { id: number; legal_name: string; gstin: string; city: string }) => ({
        id: b.id,
        label: `${b.legal_name} (GSTIN: ${b.gstin})`,
        meta: b.city,
      })),
    },
    {
      title: 'Vehicle Compliance Documents (RC / Insurance / Permit)',
      type: 'vehicle_document',
      items: (data?.vehicle_documents ?? []).map((d: { id: number; document_type: string; document_number: string; vehicle?: { registration_number: string } }) => ({
        id: d.id,
        label: `${d.vehicle?.registration_number ?? 'Truck'} — ${d.document_type.toUpperCase()}`,
        meta: d.document_number,
      })),
    },
    {
      title: 'Driver KYC Documents',
      type: 'driver_document',
      items: (data?.driver_documents ?? []).map((d: { id: number; document_type: string; document_number: string; driver?: { full_name: string } }) => ({
        id: d.id,
        label: `${d.driver?.full_name ?? 'Driver'} — ${d.document_type.toUpperCase()}`,
        meta: d.document_number,
      })),
    },
    {
      title: 'Proof of Delivery (e-POD) Queue',
      type: 'pod',
      items: (data?.pods ?? []).map((p: { id: number; receiver_name: string; booking?: { booking_number: string } }) => ({
        id: p.id,
        label: `${p.booking?.booking_number ?? 'Booking'} — Signed by ${p.receiver_name}`,
        meta: 'Approve to release transporter settlement eligibility',
      })),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1E3B]">Document & KYC Verification Queue</h1>
        <p className="text-sm text-slate-500">Review GST certificates, vehicle/driver compliance & digital PODs</p>
      </div>

      {sections.map((sec) => (
        <div key={sec.type} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-bold text-[#0B1E3B]">{sec.title}</h2>
          {sec.items.length === 0 ? (
            <p className="text-sm text-slate-400">No pending items in this queue.</p>
          ) : (
            <div className="space-y-2.5">
              {sec.items.map((item: { id: number; label: string; meta: string }) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-[#0B1E3B]">{item.label}</div>
                    <div className="text-xs text-slate-500">{item.meta}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => decideMutation.mutate({ entity_type: sec.type, entity_id: item.id, decision: 'verified' })}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decideMutation.mutate({
                          entity_type: sec.type,
                          entity_id: item.id,
                          decision: 'rejected',
                          reason: 'Document illegible or expired',
                        })
                      }
                      className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
