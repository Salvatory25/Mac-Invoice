import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { OnboardingPage } from '@/pages/auth/OnboardingPage';

const rpcMock = vi.fn().mockResolvedValue({ data: { id: 'biz-123' }, error: null });

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
  isSupabaseConfigured: true,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'owner@company.co.tz' },
    refreshContext: vi.fn().mockResolvedValue(undefined),
    signOut: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe('OnboardingPage 4-Step Wizard (with Billing & Verification)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    rpcMock.mockClear();
  });

  it('advances smoothly through all 4 steps and submits payment for Super-Admin verification', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>
    );

    // Step 1: Business Profile
    expect(screen.getByText(/step 1 of 4/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/business name/i), 'MacTech Digital Ltd');
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step 2: Location & Currency
    expect(screen.getByText(/step 2 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step 3: Tax & Contacts
    expect(screen.getByText(/step 3 of 4/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continue/i }));

    // Step 4: Billing & Payment
    expect(screen.getByText(/step 4 of 4/i)).toBeInTheDocument();
    expect(screen.getByText(/billing & payment verification/i)).toBeInTheDocument();
    expect(rpcMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/transaction reference/i), 'MPESA-998877');
    await user.click(screen.getByRole('button', { name: /submit payment/i }));

    expect(rpcMock).toHaveBeenCalledWith(
      'create_business_with_owner',
      expect.objectContaining({ p_name: 'MacTech Digital Ltd', p_currency: 'TZS' })
    );
    expect(rpcMock).toHaveBeenCalledWith(
      'submit_onboarding_payment',
      expect.objectContaining({
        p_business_id: 'biz-123',
        p_billing_cycle: 'monthly',
        p_reference_number: 'MPESA-998877',
      })
    );
  });
});
