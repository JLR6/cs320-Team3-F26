import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { ForgotPasswordForm } from './ForgotPasswordForm';

const resetPasswordForEmail = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { resetPasswordForEmail } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));

describe('ForgotPasswordForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPasswordForEmail.mockResolvedValue({ error: null });
  });

  // keeps the action disabled until an email address is provided
  it('requires an email address before submission', () => {
    render(<ForgotPasswordForm />);

    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  // submits the reset request with the application callback url
  it('shows confirmation after requesting a password reset', async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.type(
      screen.getByPlaceholderText('Email address'),
      'me@example.com',
    );
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() =>
      expect(resetPasswordForEmail).toHaveBeenCalledWith('me@example.com', {
        redirectTo: `${window.location.origin}/passReset`,
      }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'check your inbox',
    );
    expect(toast.success).toHaveBeenCalledWith(
      'Check your email for a reset link.',
    );
  });

  // exposes both service and unexpected request failures to the user
  it('shows errors from a failed password reset request', async () => {
    resetPasswordForEmail.mockResolvedValue({
      error: { message: 'No account found' },
    });
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.type(
      screen.getByPlaceholderText('Email address'),
      'me@example.com',
    );
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText('No account found')).toBeInTheDocument();
  });
});
