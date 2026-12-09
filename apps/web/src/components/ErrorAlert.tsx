import { AlertCircle, RefreshCw } from 'lucide-react';
import type { ApiErrorDetail } from '@referralbridge/shared';

interface ErrorAlertProps {
  title?: string;
  message: string;
  details?: ApiErrorDetail[];
  onRetry?: () => void;
}

export function ErrorAlert({
  title = 'Unable to complete request',
  message,
  details,
  onRetry,
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-rose-900">{title}</h3>
          <p className="mt-1 text-sm text-rose-800">{message}</p>
          {details && details.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-800">
              {details.map((detail, idx) => (
                <li key={`${detail.field ?? 'err'}-${idx}`}>
                  {detail.field ? (
                    <span className="font-medium">{detail.field}: </span>
                  ) : null}
                  {detail.message}
                </li>
              ))}
            </ul>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 transition hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
