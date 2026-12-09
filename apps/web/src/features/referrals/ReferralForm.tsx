import { useState } from 'react';
import { Link } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  createReferralSchema,
  GENDER_LABELS,
  GENDER_OPTIONS,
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
      patientName: '',
      patientAge: undefined,
      gender: undefined,
      referralReason: '',
      requestedService: '',
      urgency: 'ROUTINE',
      sendingFacility: '',
      receivingFacility: '',
      clinicalNotes: '',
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
        patientName: '',
        patientAge: undefined,
        gender: undefined,
        referralReason: '',
        requestedService: '',
        urgency: 'ROUTINE',
        sendingFacility: '',
        receivingFacility: '',
        clinicalNotes: '',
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
              Referral Submitted Successfully
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              The referral has been recorded with initial status{' '}
              <span className="font-semibold text-slate-900">SUBMITTED</span>{' '}
              and logged in the referral timeline.
            </p>

            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-xs font-medium tracking-wide text-emerald-800 uppercase">
                Generated Referral Code
              </p>
              <p className="mt-1 font-mono text-xl font-bold tracking-tight text-emerald-950">
                {createdReferral.referralCode}
              </p>
              <p className="mt-1 text-xs text-emerald-900">
                Patient: {createdReferral.patientName} · Receiving Facility:{' '}
                {createdReferral.receivingFacility}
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
                Submit Another Referral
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
                Health Worker demo role required to submit referrals
              </p>
              <p className="mt-0.5 text-amber-900">
                Current demo role is{' '}
                <span className="font-mono font-semibold">{demoRole}</span>.
                Switch to <span className="font-mono font-semibold">HEALTH_WORKER</span>{' '}
                to create a referral.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDemoRole('HEALTH_WORKER')}
            className="shrink-0 rounded-lg bg-amber-800 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-amber-900"
          >
            Switch to Health Worker
          </button>
        </div>
      )}

      {submitError && (
        <ErrorAlert
          title="Could not submit referral"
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
            Patient & Referral Information
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Fields marked with <span className="font-semibold text-rose-600">*</span>{' '}
            are required. Enter synthetic demonstration data only.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <label
              htmlFor="patientName"
              className="block text-sm font-medium text-slate-800"
            >
              Patient Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="patientName"
              type="text"
              placeholder="e.g., Abebe Bikila (Demo)"
              aria-invalid={Boolean(errors.patientName)}
              aria-describedby={
                errors.patientName ? 'patientName-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('patientName')}
            />
            {errors.patientName && (
              <p
                id="patientName-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.patientName.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="patientAge"
              className="block text-sm font-medium text-slate-800"
            >
              Patient Age <span className="text-xs font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              id="patientAge"
              type="number"
              min={0}
              max={130}
              placeholder="e.g., 42"
              aria-invalid={Boolean(errors.patientAge)}
              aria-describedby={
                errors.patientAge ? 'patientAge-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('patientAge', {
                setValueAs: (val) => {
                  if (val === '' || val === null || val === undefined) {
                    return undefined;
                  }
                  const parsed = Number(val);
                  return Number.isNaN(parsed) ? Number.NaN : parsed;
                },
              })}
            />
            {errors.patientAge && (
              <p
                id="patientAge-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.patientAge.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="gender"
              className="block text-sm font-medium text-slate-800"
            >
              Gender <span className="text-xs font-normal text-slate-400">(Optional)</span>
            </label>
            <select
              id="gender"
              aria-invalid={Boolean(errors.gender)}
              aria-describedby={errors.gender ? 'gender-error' : undefined}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('gender', {
                setValueAs: (val) => (val === '' ? undefined : val),
              })}
            >
              <option value="">Not specified</option>
              {GENDER_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {GENDER_LABELS[option]}
                </option>
              ))}
            </select>
            {errors.gender && (
              <p
                id="gender-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.gender.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="sendingFacility"
              className="block text-sm font-medium text-slate-800"
            >
              Sending Facility <span className="text-rose-600">*</span>
            </label>
            <input
              id="sendingFacility"
              type="text"
              placeholder="e.g., Kirkos Health Center"
              aria-invalid={Boolean(errors.sendingFacility)}
              aria-describedby={
                errors.sendingFacility ? 'sendingFacility-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('sendingFacility')}
            />
            {errors.sendingFacility && (
              <p
                id="sendingFacility-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.sendingFacility.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="receivingFacility"
              className="block text-sm font-medium text-slate-800"
            >
              Receiving Facility <span className="text-rose-600">*</span>
            </label>
            <input
              id="receivingFacility"
              type="text"
              placeholder="e.g., Tikur Anbessa Specialized Hospital"
              aria-invalid={Boolean(errors.receivingFacility)}
              aria-describedby={
                errors.receivingFacility ? 'receivingFacility-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('receivingFacility')}
            />
            {errors.receivingFacility && (
              <p
                id="receivingFacility-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.receivingFacility.message}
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
              placeholder="e.g., Cardiology Consultation / Echo"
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
              htmlFor="referralReason"
              className="block text-sm font-medium text-slate-800"
            >
              Referral Reason <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="referralReason"
              rows={3}
              placeholder="Summarize primary clinical reason for referral..."
              aria-invalid={Boolean(errors.referralReason)}
              aria-describedby={
                errors.referralReason ? 'referralReason-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('referralReason')}
            />
            {errors.referralReason && (
              <p
                id="referralReason-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.referralReason.message}
              </p>
            )}
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="clinicalNotes"
              className="block text-sm font-medium text-slate-800"
            >
              Additional Notes{' '}
              <span className="text-xs font-normal text-slate-400">
                (Optional · synthetic demo data only)
              </span>
            </label>
            <textarea
              id="clinicalNotes"
              rows={3}
              placeholder="Optional vitals summary, prior labs, or transport notes..."
              aria-invalid={Boolean(errors.clinicalNotes)}
              aria-describedby={
                errors.clinicalNotes ? 'clinicalNotes-error' : undefined
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              {...register('clinicalNotes')}
            />
            {errors.clinicalNotes && (
              <p
                id="clinicalNotes-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-600"
              >
                {errors.clinicalNotes.message}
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
