import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  REFERRAL_STATUS_LABELS,
  REFERRAL_STATUSES,
  URGENCY_LABELS,
  URGENCY_LEVELS,
  type ReferralDto,
  type ReferralStatus,
  type UrgencyLevel,
} from '@referralbridge/shared';
import { FilePlus2, FolderKanban, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorAlert } from '../components/ErrorAlert';
import { fetchReferrals } from '../features/referrals/api';
import { ReferralListTable } from '../features/referrals/ReferralListTable';
import { useDemoRole } from '../hooks/useDemoRole';
import { ApiClientError } from '../lib/apiClient';

export function ReferralListPage() {
  const { demoRole } = useDemoRole();
  const [referrals, setReferrals] = useState<ReferralDto[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReferralStatus | ''>('');
  const [urgency, setUrgency] = useState<UrgencyLevel | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | Error | null>(null);

  const loadReferrals = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetchReferrals(
          {
            search: search || undefined,
            status: status || undefined,
            urgency: urgency || undefined,
          },
          demoRole,
          signal,
        );
        setReferrals(result.referrals);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error ? err : new Error('Failed to load referrals.'),
        );
      } finally {
        setLoading(false);
      }
    },
    [demoRole, search, status, urgency],
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadReferrals(controller.signal);
    }, 150);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadReferrals]);

  const hasFilters = Boolean(search.trim() || status || urgency);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Referrals
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse, search, and inspect submitted patient referrals.
          </p>
        </div>

        <Link
          to="/referrals/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          New Referral
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-4">
        <div className="md:col-span-2">
          <label htmlFor="referral-search" className="sr-only">
            Search referrals
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="referral-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code, patient, service, or facility..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="status-filter"
            value={status}
            onChange={(e) => setStatus(e.target.value as ReferralStatus | '')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {REFERRAL_STATUSES.map((item) => (
              <option key={item} value={item}>
                {REFERRAL_STATUS_LABELS[item]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="urgency-filter" className="sr-only">
            Filter by urgency
          </label>
          <select
            id="urgency-filter"
            value={urgency}
            onChange={(e) => setUrgency(e.target.value as UrgencyLevel | '')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          >
            <option value="">All Urgencies</option>
            {URGENCY_LEVELS.map((item) => (
              <option key={item} value={item}>
                {URGENCY_LABELS[item]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <ErrorAlert
          title="Unable to retrieve referrals"
          message={error.message}
          details={error instanceof ApiClientError ? error.details : undefined}
          onRetry={() => void loadReferrals()}
        />
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="space-y-3">
            <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
            <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ) : !error && referrals.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={
            hasFilters
              ? 'No matching referrals found'
              : 'No referrals recorded yet'
          }
          description={
            hasFilters
              ? 'Try clearing your search or filter selections.'
              : 'Submit a new referral to see it listed here.'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatus('');
                  setUrgency('');
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/referrals/new"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Create Referral
              </Link>
            )
          }
        />
      ) : referrals.length > 0 ? (
        <ReferralListTable referrals={referrals} />
      ) : null}
    </div>
  );
}
