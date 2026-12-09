import {
  REFERRAL_STATUS_LABELS,
  type ReferralStatus,
} from '@referralbridge/shared';

const STATUS_STYLES: Record<ReferralStatus, string> = {
  SUBMITTED: 'bg-sky-50 text-sky-800 border-sky-200',
  ACCEPTED: 'bg-teal-50 text-teal-800 border-teal-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  CLARIFICATION_REQUESTED: 'bg-amber-50 text-amber-800 border-amber-200',
  ARRIVED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  IN_PROGRESS: 'bg-violet-50 text-violet-800 border-violet-200',
  FEEDBACK_SENT: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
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
