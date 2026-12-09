import { useState } from 'react';
import { Link } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CONSENT_STATUS_LABELS,
  CONSENT_STATUSES,
  createReferralSchema,
  INITIAL_REFERRAL_STATUS,
  URGENCY_LABELS,
  URGENCY_LEVELS,
  type CreateReferralData,
  type CreateReferralInput,
  type ReferralDto,
} from '@referralbridge/shared';
import { CheckCircle2, Loader2, Send, ShieldAlert } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { ErrorAlert } from '../../components/ErrorAlert';
import { useDemoRole } from '../../hooks/useDemoRole';
import { ApiClientError } from '../../lib/apiClient';
import { createReferral } from './api';

export function ReferralForm() {
  const { demoRole, canCreateReferral, setDemoRole } = useDemoRole();
  const [submitError, setSubmitError] = useState<ApiClientError | Error | null>(
    null,
  );
  const [createdReferral, setCreatedReferral] = useState<ReferralDto | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateReferralInput>({
    resolver: zodResolver(createReferralSchema),
    defaultValues: {
      patientReferenceId: '',
      senderFacilityId: '',
      receiverFacilityId: '',
      requestedDepartmentId: undefined,
      requestedService: '',
      urgency: 'ROUTINE',
      shortReason: '',
      safetyWarning: '',
      consentStatus: 'RECORDED',
    },
  });

  const onSubmit = async (rawValues: CreateReferralInput) => {
    if (isSubmitting) return;
    setSubmitError(null);

    try {
      const data: CreateReferralData = createReferralSchema.parse(rawValues);
      const saved = await createReferral(data, demoRole);
      setCreatedReferral(saved);
      reset({
        patientReferenceId: '',
        senderFacilityId: '',
        receiverFacilityId: '',
        requestedDepartmentId: undefined,
        requestedService: '',
        urgency: 'ROUTINE',
        shortReason: '',
        safetyWarning: '',
        consentStatus: 'RECORDED',
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error
          : new Error('Unable to submit referral.'),
      );
    }
  };

  if (createdReferral) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900">
              Referral Created Successfully
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              The referral has been recorded with initial status{' '}
              <span className="font-semibold text-slate-900">
                {INITIAL_REFERRAL_STATUS}
              </span>{' '}
              and logged in the referral timeline.
            </p>

            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-medium tracking-wide text-emerald-800 uppercase">
                Public Referral ID
              </p>
              <p className="mt-1 font-mono text-xl font-bold tracking-tight text-emerald-950">
                {createdReferral.publicReferralId}
              </p>
              <p className="mt-1 text-xs text-emerald-900">
                Patient Reference:{' '}
                {createdReferral.patientReference?.displayName ??
                  createdReferral.patientReferenceId}{' '}
                · Receiving Facility:{' '}
                {createdReferral.receiverFacility?.name ??
                  createdReferral.receiverFacilityId}
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to={`/referrals/${createdReferral.id}`}
                className="inline-flex items-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800"
              >
                View Referral Details
              </Link>
              <Link
                to="/referrals"
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Go to Referral List
              </Link>
              <button
                type="button"
                onClick={() => setCreatedReferral(null)}
                className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Create Another Referral
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!canCreateReferral && (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold">
                Sender Clinician role required to create referrals
              </p>
              <p className="mt-0.5 text-amber-900">
                Current demo role is{' '}
                <span className="font-mono font-semibold">{demoRole}</span>.
                Switch to{' '}
                <span className="font-mono font-semibold">SENDER_CLINICIAN</span>{' '}
                to create a referral.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDemoRole('SENDER_CLINICIAN')}
            className="shrink-0 rounded-lg bg-amber-800 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-amber-900"
          >
            Switch to Sender Clinician
          </button>
        </div>
      )}

      {submitError && (
        <ErrorAlert
          title="Could not create referral"
          message={submitError.message}
          details={
            submitError instanceof ApiClientError
              ? submitError.details
              : undefined
          }
        />
      )}

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Referral Contract Information
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Fields marked with{' '}
            <span className="font-semibold text-rose-600">*</span> are required.
            Use synthetic demonstration IDs only.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="patientReferenceId"
              className="block text-sm font-medium text-slate-800"
            >
              Patient Reference ID <span className="text-rose-600">*</span>
            </label>
            <input
              id="patientReferenceId"
              type="text"
              placeholder="UUID of PatientReference"
              aria-invalid={Boolean(errors.patientReferenceId)}
              aria-describedby={
                errors.patientReferenceId
                  ? 'patientReferenceId-error'
                  : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('patientReferenceId')}
            />
            {errors.patientReferenceId && (
              <p
                id="patientReferenceId-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.patientReferenceId.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="consentStatus"
              className="block text-sm font-medium text-slate-800"
            >
              Consent Status <span className="text-rose-600">*</span>
            </label>
            <select
              id="consentStatus"
              aria-invalid={Boolean(errors.consentStatus)}
              aria-describedby={
                errors.consentStatus ? 'consentStatus-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('consentStatus')}
            >
              {CONSENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {CONSENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            {errors.consentStatus && (
              <p
                id="consentStatus-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.consentStatus.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="senderFacilityId"
              className="block text-sm font-medium text-slate-800"
            >
              Sending Facility ID <span className="text-rose-600">*</span>
            </label>
            <input
              id="senderFacilityId"
              type="text"
              placeholder="UUID of sending Facility"
              aria-invalid={Boolean(errors.senderFacilityId)}
              aria-describedby={
                errors.senderFacilityId ? 'senderFacilityId-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('senderFacilityId')}
            />
            {errors.senderFacilityId && (
              <p
                id="senderFacilityId-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.senderFacilityId.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="receiverFacilityId"
              className="block text-sm font-medium text-slate-800"
            >
              Receiving Facility ID <span className="text-rose-600">*</span>
            </label>
            <input
              id="receiverFacilityId"
              type="text"
              placeholder="UUID of receiving Facility"
              aria-invalid={Boolean(errors.receiverFacilityId)}
              aria-describedby={
                errors.receiverFacilityId
                  ? 'receiverFacilityId-error'
                  : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('receiverFacilityId')}
            />
            {errors.receiverFacilityId && (
              <p
                id="receiverFacilityId-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.receiverFacilityId.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="requestedService"
              className="block text-sm font-medium text-slate-800"
            >
              Requested Service <span className="text-rose-600">*</span>
            </label>
            <input
              id="requestedService"
              type="text"
              placeholder="e.g., Complete Blood Count / Laboratory"
              aria-invalid={Boolean(errors.requestedService)}
              aria-describedby={
                errors.requestedService ? 'requestedService-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('requestedService')}
            />
            {errors.requestedService && (
              <p
                id="requestedService-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.requestedService.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="urgency"
              className="block text-sm font-medium text-slate-800"
            >
              Urgency Level <span className="text-rose-600">*</span>
            </label>
            <select
              id="urgency"
              aria-invalid={Boolean(errors.urgency)}
              aria-describedby={errors.urgency ? 'urgency-error' : undefined}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('urgency')}
            >
              {URGENCY_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {URGENCY_LABELS[level]}
                </option>
              ))}
            </select>
            {errors.urgency && (
              <p
                id="urgency-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.urgency.message}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="shortReason"
              className="block text-sm font-medium text-slate-800"
            >
              Short Referral Reason <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="shortReason"
              rows={3}
              placeholder="Concise reason for referral..."
              aria-invalid={Boolean(errors.shortReason)}
              aria-describedby={
                errors.shortReason ? 'shortReason-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('shortReason')}
            />
            {errors.shortReason && (
              <p
                id="shortReason-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.shortReason.message}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="safetyWarning"
              className="block text-sm font-medium text-slate-800"
            >
              Safety Warning{' '}
              <span className="text-xs font-normal text-slate-400">
                (Optional)
              </span>
            </label>
            <input
              id="safetyWarning"
              type="text"
              placeholder="Optional alert or precaution..."
              aria-invalid={Boolean(errors.safetyWarning)}
              aria-describedby={
                errors.safetyWarning ? 'safetyWarning-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('safetyWarning')}
            />
            {errors.safetyWarning && (
              <p
                id="safetyWarning-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.safetyWarning.message}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
          <Link
            to="/referrals"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting || !canCreateReferral}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Submit Referral
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
