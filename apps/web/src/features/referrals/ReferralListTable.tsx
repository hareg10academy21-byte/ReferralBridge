import { Link } from 'react-router-dom';
import type { ReferralDto } from '@referralbridge/shared';
import { ArrowRight } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { UrgencyBadge } from '../../components/UrgencyBadge';
import { formatShortDate } from '../../lib/format';

export function ReferralListTable({ referrals }: { referrals: ReferralDto[] }) {
  return (
    <>
      {/* Desktop / Tablet Table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <tr>
                <th scope="col" className="px-4 py-3.5">
                  Referral ID
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Patient
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Requested Service
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Sending Facility
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Receiving Facility
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Urgency
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Status
                </th>
                <th scope="col" className="px-4 py-3.5">
                  Created
                </th>
                <th scope="col" className="px-4 py-3.5 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {referrals.map((referral) => {
                const patientLabel =
                  referral.patientReference?.displayName ??
                  referral.patientReferenceId;
                const senderLabel =
                  referral.senderFacility?.name ?? referral.senderFacilityId;
                const receiverLabel =
                  referral.receiverFacility?.name ??
                  referral.receiverFacilityId;

                return (
                  <tr
                    key={referral.id}
                    className="transition hover:bg-slate-50/75"
                  >
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
                      {referral.publicReferralId}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">
                      {patientLabel}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {referral.requestedService}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{senderLabel}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      {receiverLabel}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <UrgencyBadge urgency={referral.urgency} />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusBadge status={referral.status} />
                    </td>
                    <td className="px-4 py-3.5 text-slate-500 whitespace-nowrap tabular-nums">
                      {formatShortDate(referral.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={`/referrals/${referral.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                      >
                        View Details
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {referrals.map((referral) => {
          const patientLabel =
            referral.patientReference?.displayName ??
            referral.patientReferenceId;
          const senderLabel =
            referral.senderFacility?.name ?? referral.senderFacilityId;
          const receiverLabel =
            referral.receiverFacility?.name ?? referral.receiverFacilityId;

          return (
            <div
              key={referral.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-teal-800">
                    {referral.publicReferralId}
                  </p>
                  <p className="mt-1 text-base font-semibold text-slate-900">
                    {patientLabel}
                  </p>
                </div>
                <StatusBadge status={referral.status} />
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div>
                  <dt className="text-slate-500">Service</dt>
                  <dd className="font-medium text-slate-800">
                    {referral.requestedService}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Urgency</dt>
                  <dd className="mt-0.5">
                    <UrgencyBadge urgency={referral.urgency} />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">From</dt>
                  <dd className="font-medium text-slate-800">{senderLabel}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">To</dt>
                  <dd className="font-medium text-slate-800">{receiverLabel}</dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">
                  {formatShortDate(referral.createdAt)}
                </span>
                <Link
                  to={`/referrals/${referral.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  View Details
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
