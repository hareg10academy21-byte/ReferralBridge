import type { LucideIcon } from 'lucide-react';

interface SummaryCardProps {
  title: string;
  value: number;
  subtitle: string;
  icon: LucideIcon;
  tone?: 'slate' | 'teal' | 'sky' | 'emerald';
  loading?: boolean;
}

const TONE_CLASSES: Record<NonNullable<SummaryCardProps['tone']>, string> = {
  slate: 'bg-slate-100 text-slate-700',
  teal: 'bg-teal-50 text-teal-700',
  sky: 'bg-sky-50 text-sky-700',
  emerald: 'bg-emerald-50 text-emerald-700',
};

export function SummaryCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'slate',
  loading = false,
}: SummaryCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            {title}
          </p>
          {loading ? (
            <div className="mt-2 h-8 w-16 animate-pulse rounded-md bg-slate-200" />
          ) : (
            <p className="mt-1.5 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${TONE_CLASSES[tone]}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
}
