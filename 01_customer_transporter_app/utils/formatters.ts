export function formatINR(amount: number | null | undefined): string {
  const val = Number(amount ?? 0);
  return '₹' + val.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function formatStageLabel(stage: string | null | undefined): string {
  if (!stage) return 'Pending';
  return stage
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
