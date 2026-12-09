import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ReferralDto, ReferralSummaryDto } from '@referralbridge/shared';
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  FilePlus2,
  FolderKanban,
  Send,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { ErrorAlert } from '../components/ErrorAlert';
import { SummaryCard } from '../components/SummaryCard';
import { fetchReferrals } from '../features/referrals/api';
import { ReferralListTable } from '../features/referrals/ReferralListTable';
import { useDemoRole } from '../hooks/useDemoRole';
import { ApiClientError } from '../lib/apiClient';

const EMPTY_SUMMARY: ReferralSummaryDto = {
  total: 0,
  submitted: 0,
  accepted: 0,
  completed: 0,
};

export function DashboardPage() {
  const { demoRole, canCreateReferral } = useDemoRole();
  const [referrals, setReferrals] = useState<ReferralDto[]>([]);
  const [summary, setSummary] = useState<ReferralSummaryDto>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | Error | null>(null);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchReferrals({}, demoRole, signal);
        setReferrals(data.referrals);
        setSummary(data.summary);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err
            : new Error('Failed to load referral overview.'),
        );
      } finally {
        setLoading(false);
      }
    },
    [demoRole],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Referral Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live referral coordination metrics and recent patient submissions.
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

      {error && (
        <ErrorAlert
          title="Unable to load dashboard metrics"
          message={error.message}
          details={error instanceof ApiClientError ? error.details : undefined}
          onRetry={() => void loadData()}
        />
      )}

      <section aria-label="Referral summary statistics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Referrals"
            value={summary.total}
            subtitle="All recorded referrals"
            icon={FolderKanban}
            tone="slate"
            loading={loading}
          />
          <SummaryCard
            title="Submitted"
            value={summary.submitted}
            subtitle="Awaiting hospital review"
            icon={Send}
            tone="sky"
            loading={loading}
          />
          <SummaryCard
            title="Accepted"
            value={summary.accepted}
            subtitle="Cleared for receiving care"
            icon={FileCheck2}
            tone="teal"
            loading={loading}
          />
          <SummaryCard
            title="Completed"
            value={summary.completed}
            subtitle="Closed with final outcome"
            icon={CheckCircle2}
            tone="emerald"
            loading={loading}
          />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Recent Referrals
          </h2>
          {referrals.length > 0 && (
            <Link
              to="/referrals"
              className="text-sm font-medium text-teal-700 hover:text-teal-900"
            >
              View all referrals
            </Link>
          )}
        </div>

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="space-y-3">
              <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
              <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-12 w-full animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ) : !error && referrals.length === 0 ? (
          <EmptyState
            icon={Clock3}
            title="No referrals submitted yet"
            description={
              canCreateReferral
                ? 'Create the first patient referral to start tracking coordination across facilities.'
                : 'No referrals exist in the database yet. Switch to Health Worker to submit the first referral.'
            }
            action={
              <Link
                to="/referrals/new"
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-800"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Create First Referral
              </Link>
            }
          />
        ) : referrals.length > 0 ? (
          <ReferralListTable referrals={referrals.slice(0, 5)} />
        ) : null}
      </section>
    </div>
  );
}
