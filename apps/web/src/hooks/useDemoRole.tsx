import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { ROLES, type Role } from '@referralbridge/shared';

/**
 * TEMPORARY PROTOTYPE ROLE CONTEXT
 *
 * Isolates demo role selection in client state until RB-004 authentication
 * replaces it with verified session tokens.
 */
const STORAGE_KEY = 'referralbridge.demoRole';

interface DemoRoleContextValue {
  demoRole: Role;
  setDemoRole: (role: Role) => void;
  canCreateReferral: boolean;
}

const DemoRoleContext = createContext<DemoRoleContextValue | null>(null);

function readInitialRole(): Role {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && (ROLES as readonly string[]).includes(stored)) {
      return stored as Role;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'SENDER_CLINICIAN';
}

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  const [demoRole, setDemoRoleState] = useState<Role>(readInitialRole);

  const setDemoRole = (role: Role) => {
    setDemoRoleState(role);
    try {
      window.localStorage.setItem(STORAGE_KEY, role);
    } catch {
      // Ignore storage write errors
    }
  };

  const value = useMemo<DemoRoleContextValue>(
    () => ({
      demoRole,
      setDemoRole,
      canCreateReferral: demoRole === 'SENDER_CLINICIAN',
    }),
    [demoRole],
  );

  return (
    <DemoRoleContext.Provider value={value}>
      {children}
    </DemoRoleContext.Provider>
  );
}

export function useDemoRole(): DemoRoleContextValue {
  const context = useContext(DemoRoleContext);
  if (!context) {
    throw new Error('useDemoRole must be used within a DemoRoleProvider');
  }
  return context;
}
