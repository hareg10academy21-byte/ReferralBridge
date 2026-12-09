import {
  REFERRAL_STATUS_LABELS,
  type ReferralStatus,
} from '@referralbridge/shared';

const STATUS_STYLES: Record<ReferralStatus, string> = {
  DRAFT: 'bg-slate-100 text-slate-700 border-slate-200',
  SENT: 'bg-sky-50 text-sky-800 border-sky-200',
  RECEIVED: 'bg-blue-50 text-blue-800 border-blue-200',
  NEEDS_CLARIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  ACCEPTED: 'bg-teal-50 text-teal-800 border-teal-200',
  SCHEDULED: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  PATIENT_ARRIVED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  IN_PROGRESS: 'bg-violet-50 text-violet-800 border-violet-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  FEEDBACK_SENT: 'bg-lime-50 text-lime-800 border-lime-200',
  CLOSED: 'bg-zinc-100 text-zinc-700 border-zinc-300',
};

export function StatusBadge({ status }: { status: ReferralStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {REFERRAL_STATUS_LABELS[status]}
    </span>
  );
}
