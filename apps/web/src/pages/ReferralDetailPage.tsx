import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ReferralDto } from '@referralbridge/shared';
import { ArrowLeft, Building2, ClipboardList, User } from 'lucide-react';
import { ErrorAlert } from '../components/ErrorAlert';
import { StatusBadge } from '../components/StatusBadge';
import { UrgencyBadge } from '../components/UrgencyBadge';
import { fetchReferralById } from '../features/referrals/api';
import { ReferralEventTimeline } from '../features/referrals/ReferralEventTimeline';
import { useDemoRole } from '../hooks/useDemoRole';
import { ApiClientError } from '../lib/apiClient';
import { formatDateTime } from '../lib/format';

export function ReferralDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { demoRole } = useDemoRole();
  const [referral, setReferral] = useState<ReferralDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | Error | null>(null);

  const loadReferral = useCallback(
    async (signal?: AbortSignal) => {
      if (!id) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchReferralById(id, demoRole, signal);
        setReferral(res.referral);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(
          err instanceof Error
            ? err
            : new Error('Unable to load referral details.'),
        );
      } finally {
        setLoading(false);
      }
    },
    [demoRole, id],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadReferral(controller.signal);
    return () => controller.abort();
  }, [loadReferral]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/referrals"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Referrals
        </Link>
      </div>

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="space-y-4">
            <div className="h-6 w-56 animate-pulse rounded bg-slate-200" />
            <div className="h-24 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-32 w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      )}

      {error && (
        <ErrorAlert
          title="Unable to load referral"
          message={error.message}
          details={error instanceof ApiClientError ? error.details : undefined}
          onRetry={() => void loadReferral()}
        />
      )}

      {!loading && !error && referral && (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start">
              <div>
                <p className="font-mono text-xs font-semibold tracking-wide text-teal-800 uppercase">
                  {referral.publicReferralId}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  {referral.patientReference?.displayName ??
                    referral.patientReferenceId}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  Created {formatDateTime(referral.createdAt)} · Last updated{' '}
                  {formatDateTime(referral.updatedAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <UrgencyBadge urgency={referral.urgency} />
                <StatusBadge status={referral.status} />
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                  <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <ClipboardList
                      className="h-4 w-4 text-teal-700"
                      aria-hidden="true"
                    />
                    Referral Summary
                  </h2>
                  <dl className="mt-3 space-y-3 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Requested Service
                      </dt>
                      <dd className="mt-0.5 font-medium text-slate-900">
                        {referral.requestedService}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Short Reason
                      </dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-slate-800">
                        {referral.shortReason}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Safety Warning
                      </dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-slate-700">
                        {referral.safetyWarning ?? 'None recorded.'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <User className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    Patient Reference & Consent
                  </h2>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Health ID Ref</dt>
                      <dd className="font-mono text-xs font-medium text-slate-900">
                        {referral.patientReference?.healthIdReference ??
                          referral.patientReferenceId}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500">Consent Status</dt>
                      <dd className="font-medium text-slate-900">
                        {referral.consentStatus}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    <Building2
                      className="h-4 w-4 text-teal-700"
                      aria-hidden="true"
                    />
                    Facility Routing
                  </h2>
                  <dl className="mt-3 space-y-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Sending Facility</dt>
                      <dd className="font-medium text-slate-900">
                        {referral.senderFacility?.name ?? referral.senderFacilityId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">
                        Receiving Facility
                      </dt>
                      <dd className="font-medium text-slate-900">
                        {referral.receiverFacility?.name ??
                          referral.receiverFacilityId}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Referral Event History
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Audit trail of recorded referral lifecycle events.
            </p>
            <div className="mt-5">
              <ReferralEventTimeline events={referral.events ?? []} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
