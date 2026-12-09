import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ReferralForm } from '../features/referrals/ReferralForm';

export function NewReferralPage() {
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
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Create New Referral
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Submit a patient referral from a sending health facility to a
          receiving hospital.
        </p>
      </div>

      <ReferralForm />
    </div>
  );
}
