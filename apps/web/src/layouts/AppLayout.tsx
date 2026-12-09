import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ROLE_LABELS, type HealthResponseDto } from '@referralbridge/shared';
import {
  Activity,
  FilePlus2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchHealth } from '../features/referrals/api';
import { useAuth } from '../hooks/useAuth';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/referrals', label: 'Referrals', icon: FolderKanban, end: true },
  { to: '/referrals/new', label: 'New Referral', icon: FilePlus2, end: true },
];

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState<HealthResponseDto | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, canCreateReferral, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((res) => {
        setHealth(res);
        setHealthError(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setHealthError(true);
      });

    return () => controller.abort();
  }, []);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const dbStatusBadge = (() => {
    if (healthError) {
      return {
        dot: 'bg-rose-500',
        text: 'API Unreachable',
        pill: 'border-rose-200 bg-rose-50 text-rose-800',
      };
    }
    if (!health) {
      return {
        dot: 'bg-slate-400',
        text: 'Checking API...',
        pill: 'border-slate-200 bg-slate-100 text-slate-600',
      };
    }
    if (health.database.connected) {
      return {
        dot: 'bg-emerald-500',
        text: 'Neon DB Connected',
        pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    }
    return {
      dot: 'bg-amber-500',
      text: health.database.configured ? 'DB Unavailable' : 'DB Not Configured',
      pill: 'border-amber-200 bg-amber-50 text-amber-800',
    };
  })();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                ReferralBridge
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Care Coordination
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </span>
                {item.to === '/referrals/new' && !canCreateReferral && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                    Clinician
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {user && (
          <div className="border-t border-slate-200 p-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-teal-800 uppercase">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Authenticated Session
              </div>
              <p className="mt-1.5 truncate text-sm font-semibold text-slate-900">
                {user.fullName}
              </p>
              <p className="text-xs font-medium text-slate-600">
                {ROLE_LABELS[user.role] ?? user.role}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                {user.email}
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${dbStatusBadge.pill}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${dbStatusBadge.dot}`}
                aria-hidden="true"
              />
              {dbStatusBadge.text}
            </span>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-slate-900">
                  {user.fullName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {ROLE_LABELS[user.role] ?? user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {loggingOut ? 'Signing out...' : 'Sign out'}
              </button>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
