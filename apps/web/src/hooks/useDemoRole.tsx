import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { DEMO_ROLES, type DemoRole } from '@referralbridge/shared';

/**
 * HACKATHON DEMO ROLE CONTEXT
 *
 * Isolates demo role selection in client state so it can be replaced cleanly
 * with real authentication and session tokens in future iterations.
 */
const STORAGE_KEY = 'referralbridge.demoRole';

interface DemoRoleContextValue {
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  canCreateReferral: boolean;
}

const DemoRoleContext = createContext<DemoRoleContextValue | null>(null);

function readInitialRole(): DemoRole {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && (DEMO_ROLES as readonly string[]).includes(stored)) {
      return stored as DemoRole;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'HEALTH_WORKER';
}

export function DemoRoleProvider({ children }: { children: ReactNode }) {
  const [demoRole, setDemoRoleState] = useState<DemoRole>(readInitialRole);

  const setDemoRole = (role: DemoRole) => {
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
      canCreateReferral: demoRole === 'HEALTH_WORKER',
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
