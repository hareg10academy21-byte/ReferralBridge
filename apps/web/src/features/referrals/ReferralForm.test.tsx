import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DemoRoleProvider } from '../../hooks/useDemoRole';
import { ReferralForm } from './ReferralForm';

function renderForm() {
  return render(
    <MemoryRouter>
      <DemoRoleProvider>
        <ReferralForm />
      </DemoRoleProvider>
    </MemoryRouter>,
  );
}

describe('ReferralForm', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows field validation errors when required fields are empty', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    expect(
      await screen.findByText(/patient name must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/sending facility must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/receiving facility must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/requested service must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/referral reason must be at least 5 characters/i),
    ).toBeInTheDocument();
  });

  it('submits valid referral and displays generated referral code', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          referral: {
            id: 'ref_123',
            referralCode: 'RB-20261209-9XYZ',
            patientName: 'Makeda Lemma',
            patientAge: 29,
            gender: 'FEMALE',
            referralReason: 'High-risk prenatal ultrasound assessment',
            requestedService: 'Obstetrics Ultrasound',
            urgency: 'URGENT',
            sendingFacility: 'Arada Health Center',
            receivingFacility: 'Gandhi Memorial Hospital',
            clinicalNotes: null,
            status: 'SUBMITTED',
            createdAt: '2026-12-09T20:10:00.000Z',
            updatedAt: '2026-12-09T20:10:00.000Z',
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

    renderForm();

    await user.type(screen.getByLabelText(/patient name/i), 'Makeda Lemma');
    await user.type(screen.getByLabelText(/patient age/i), '29');
    await user.selectOptions(screen.getByLabelText(/gender/i), 'FEMALE');
    await user.type(
      screen.getByLabelText(/sending facility/i),
      'Arada Health Center',
    );
    await user.type(
      screen.getByLabelText(/receiving facility/i),
      'Gandhi Memorial Hospital',
    );
    await user.type(
      screen.getByLabelText(/requested service/i),
      'Obstetrics Ultrasound',
    );
    await user.selectOptions(screen.getByLabelText(/urgency level/i), 'URGENT');
    await user.type(
      screen.getByLabelText(/referral reason/i),
      'High-risk prenatal ultrasound assessment',
    );

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    expect(
      await screen.findByText('Referral Submitted Successfully'),
    ).toBeInTheDocument();
    expect(screen.getByText('RB-20261209-9XYZ')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-demo-role']).toBe(
      'HEALTH_WORKER',
    );
  });

  it('displays API error message when backend rejects or fails', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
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

    renderForm();

    await user.type(screen.getByLabelText(/patient name/i), 'Makeda Lemma');
    await user.type(
      screen.getByLabelText(/sending facility/i),
      'Arada Health Center',
    );
    await user.type(
      screen.getByLabelText(/receiving facility/i),
      'Gandhi Memorial Hospital',
    );
    await user.type(
      screen.getByLabelText(/requested service/i),
      'Obstetrics Ultrasound',
    );
    await user.type(
      screen.getByLabelText(/referral reason/i),
      'High-risk prenatal ultrasound assessment',
    );

    await user.click(screen.getByRole('button', { name: /submit referral/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Database is not configured/i,
      );
    });
  });
});
