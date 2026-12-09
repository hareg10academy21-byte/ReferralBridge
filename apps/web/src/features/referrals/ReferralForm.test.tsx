import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../hooks/useAuth';
import { ReferralForm } from './ReferralForm';

function renderAuthenticatedForm() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <ReferralForm />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function makeMeResponse() {
  return new Response(
    JSON.stringify({
      user: {
        id: '40000000-0000-4000-8000-000000000001',
        fullName: 'Nurse Hana',
        email: 'hana.sender@demo.referralbridge.local',
        role: 'SENDER_CLINICIAN',
        facilityId: '10000000-0000-4000-8000-000000000001',
        departmentId: null,
      },
    }),
    {
      status: 200,
      headers: { 'content-type': 'application/json' },
    },
  );
}

describe('ReferralForm', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows field validation errors when required fields are empty', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(makeMeResponse()));

    renderAuthenticatedForm();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /submit referral/i }),
      ).toBeEnabled();
    });

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    expect(
      await screen.findByText(/patient reference id must be a valid uuid/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/receiving facility id must be a valid uuid/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/requested service must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/short referral reason must be at least 5 characters/i),
    ).toBeInTheDocument();
  });

  it('submits valid referral with cookie credentials and without x-demo-role', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeMeResponse())
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            referral: {
              id: '60000000-0000-4000-8000-000000000001',
              publicReferralId: 'RB-20261210-9XYZ',
              patientReferenceId: '30000000-0000-4000-8000-000000000001',
              senderFacilityId: '10000000-0000-4000-8000-000000000001',
              receiverFacilityId: '10000000-0000-4000-8000-000000000002',
              requestedDepartmentId: null,
              requestedService: 'Complete Blood Count',
              urgency: 'URGENT',
              shortReason: 'Persistent fever requiring laboratory workup',
              safetyWarning: null,
              consentStatus: 'RECORDED',
              status: 'DRAFT',
              appointmentStart: null,
              appointmentEnd: null,
              ticketNumber: null,
              clarificationReason: null,
              rejectionReason: null,
              createdBy: '40000000-0000-4000-8000-000000000001',
              assignedTo: null,
              createdAt: '2026-12-10T00:00:00.000Z',
              updatedAt: '2026-12-10T00:00:00.000Z',
              version: 1,
              events: [],
            },
          }),
          {
            status: 201,
            headers: { 'content-type': 'application/json' },
          },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderAuthenticatedForm();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /submit referral/i }),
      ).toBeEnabled();
    });

    await user.type(
      screen.getByLabelText(/patient reference id/i),
      '30000000-0000-4000-8000-000000000001',
    );
    await user.type(
      screen.getByLabelText(/receiving facility id/i),
      '10000000-0000-4000-8000-000000000002',
    );
    await user.type(
      screen.getByLabelText(/requested service/i),
      'Complete Blood Count',
    );
    await user.selectOptions(screen.getByLabelText(/urgency level/i), 'URGENT');
    await user.type(
      screen.getByLabelText(/short referral reason/i),
      'Persistent fever requiring laboratory workup',
    );

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    expect(
      await screen.findByText('Referral Created Successfully'),
    ).toBeInTheDocument();
    expect(screen.getByText('RB-20261210-9XYZ')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, postInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(postInit.credentials).toBe('include');
    expect(
      (postInit.headers as Record<string, string>)['x-demo-role'],
    ).toBeUndefined();
  });

  it('displays API error message when backend rejects or fails', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(makeMeResponse())
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              error: {
                code: 'DATABASE_NOT_CONFIGURED',
                message:
                  'Database is not configured. Set DATABASE_URL in .env to connect to Neon PostgreSQL.',
              },
            }),
            {
              status: 503,
              headers: { 'content-type': 'application/json' },
            },
          ),
        ),
    );

    renderAuthenticatedForm();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /submit referral/i }),
      ).toBeEnabled();
    });

    await user.type(
      screen.getByLabelText(/patient reference id/i),
      '30000000-0000-4000-8000-000000000001',
    );
    await user.type(
      screen.getByLabelText(/receiving facility id/i),
      '10000000-0000-4000-8000-000000000002',
    );
    await user.type(
      screen.getByLabelText(/requested service/i),
      'Complete Blood Count',
    );
    await user.type(
      screen.getByLabelText(/short referral reason/i),
      'Persistent fever requiring laboratory workup',
    );

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Database is not configured/i,
      );
    });
  });
});
