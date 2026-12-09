import {
  REFERRAL_EVENT_TYPE_LABELS,
  type ReferralEventDto,
} from '@referralbridge/shared';
import { Clock } from 'lucide-react';
import { formatDateTime } from '../../lib/format';

export function ReferralEventTimeline({
  events,
}: {
  events: ReferralEventDto[];
}) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No referral events recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-5 border-l border-slate-200 pl-5">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span
            className="absolute -left-[25px] top-1 flex h-3 w-3 items-center justify-center rounded-full border-2 border-teal-700 bg-white"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-800">
              {REFERRAL_EVENT_TYPE_LABELS[event.eventType] ?? event.eventType}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {formatDateTime(event.serverCreatedAt)}
            </span>
          </div>
          {event.note && (
            <p className="mt-1.5 text-sm text-slate-700">{event.note}</p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Status:{' '}
            <span className="font-mono font-medium text-slate-700">
              {event.fromStatus ? `${event.fromStatus} → ` : ''}
              {event.toStatus}
            </span>
          </p>
        </li>
      ))}
    </ol>
  );
}
