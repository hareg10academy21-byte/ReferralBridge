import { URGENCY_LABELS, type Urgency } from '@referralbridge/shared';

const URGENCY_STYLES: Record<Urgency, string> = {
  ROUTINE: 'bg-slate-100 text-slate-700 border-slate-200',
  URGENT: 'bg-amber-50 text-amber-800 border-amber-200',
};

export function UrgencyBadge({ urgency }: { urgency: Urgency }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${URGENCY_STYLES[urgency]}`}
    >
      {URGENCY_LABELS[urgency]}
    </span>
  );
}
