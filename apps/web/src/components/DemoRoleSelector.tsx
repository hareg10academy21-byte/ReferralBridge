import {
  DEMO_ROLE_LABELS,
  DEMO_ROLES,
  type DemoRole,
} from '@referralbridge/shared';
import { UserCog } from 'lucide-react';
import { useDemoRole } from '../hooks/useDemoRole';

export function DemoRoleSelector() {
  const { demoRole, setDemoRole } = useDemoRole();

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="demo-role-select"
        className="hidden items-center gap-1.5 text-xs font-medium text-slate-600 sm:flex"
      >
        <UserCog className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <span>Demo Role</span>
      </label>
      <select
        id="demo-role-select"
        aria-label="Active demo role"
        value={demoRole}
        onChange={(e) => setDemoRole(e.target.value as DemoRole)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-xs transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none sm:text-sm"
      >
        {DEMO_ROLES.map((role) => (
          <option key={role} value={role}>
            {DEMO_ROLE_LABELS[role]}
          </option>
        ))}
      </select>
    </div>
  );
}
