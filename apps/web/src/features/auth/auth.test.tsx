import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import { AuthProvider } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { LoginPage } from '../../pages/LoginPage';

function renderAuthApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<div>Protected Dashboard Content</div>} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('RB-004 Frontend Auth Flow', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('redirects unauthenticated users from protected routes to /login and validates login inputs', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'UNAUTHENTICATED',
              message: 'Authentication is required.',
            },
          }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    renderAuthApp('/');

    expect(
      await screen.findByRole('heading', { name: /sign in/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
  });

  it('signs in via POST /api/auth/login with credentials: include and renders authenticated user without role selector', async () => {
    const user = userEvent.setup();
    const authUser = {
      id: '40000000-0000-4000-8000-000000000001',
      fullName: 'Nurse Hana',
      email: 'hana.sender@demo.referralbridge.local',
      role: 'SENDER_CLINICIAN',
      facilityId: '10000000-0000-4000-8000-000000000001',
      departmentId: null,
    };

    const fetchMock = vi
      .fn()
      // Initial GET /api/me -> 401
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'UNAUTHENTICATED', message: 'Not signed in' },
          }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
      )
      // POST /api/auth/login -> 200
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ user: authUser }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      // GET /api/health inside AppLayout
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'ok',
            service: 'referralbridge-api',
            timestamp: '2026-12-10T00:00:00.000Z',
            database: { configured: true, connected: true },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      )
      // POST /api/auth/logout -> 200
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );

    vi.stubGlobal('fetch', fetchMock);

    renderAuthApp('/');

    await screen.findByRole('heading', { name: /sign in/i });
    await user.type(
      screen.getByLabelText(/email address/i),
      'hana.sender@demo.referralbridge.local',
    );
    await user.type(screen.getByLabelText(/password/i), 'StrongDemo123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText('Protected Dashboard Content'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Nurse Hana').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sender Clinician').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/active demo role/i)).not.toBeInTheDocument();

    const [, loginInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(loginInit.credentials).toBe('include');

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /sign in/i }),
      ).toBeInTheDocument();
    });
  });
});
