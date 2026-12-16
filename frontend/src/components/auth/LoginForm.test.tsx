import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { LoginForm } from './LoginForm';

const { signInWithPassword, signOut, ensureUser, replace, refresh } =
  vi.hoisted(() => ({
    // control authentication and navigation calls in each test
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    ensureUser: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
  }));

// keep external services isolated from the form tests
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { signInWithPassword, signOut } }),
}));
vi.mock('@/lib/auth/ensure-user', () => ({ ensureUser }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
}));

type User = ReturnType<typeof userEvent.setup>;

async function submitValid(user: User) {
  // enter valid credentials and submit the form
  await user.type(screen.getByPlaceholderText('Email'), 'alex@example.com');
  await user.type(screen.getByPlaceholderText('Password'), 'password123');
  await user.click(screen.getByRole('button', { name: 'Sign In' }));
}

describe('LoginForm', () => {
  // reset shared mocks before every test
  beforeEach(() => {
    vi.clearAllMocks();
    ensureUser.mockResolvedValue(undefined);
    signOut.mockResolvedValue({ error: null });
  });
  // shows errors and does not call supabase when the form is empty
  it('shows errors and does not call Supabase when the form is empty', async () => {
    const user = userEvent.setup();
    render(<LoginForm next="/dashboard" />);
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByText('Enter a valid email address'),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(signInWithPassword).not.toHaveBeenCalled();
  });
  // logs in and goes to the next path
  it('logs in and goes to the next path', async () => {
    // simulate a successful login response
    signInWithPassword.mockResolvedValue({
      data: { session: {} },
      error: null,
    });
    const user = userEvent.setup();
    render(<LoginForm next="/feed" />);
    await submitValid(user);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/feed'));
    expect(refresh).toHaveBeenCalled();
    expect(ensureUser).toHaveBeenCalledWith(expect.anything(), {});
    expect(ensureUser.mock.invocationCallOrder[0]).toBeLessThan(
      replace.mock.invocationCallOrder[0],
    );
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'alex@example.com',
      password: 'password123',
    });
  });
  // shows one vague message for wrong credentials
  it('shows one vague message for wrong credentials', async () => {
    // simulate invalid login details
    signInWithPassword.mockResolvedValue({
      error: { code: 'invalid_credentials' },
    });
    const user = userEvent.setup();
    render(<LoginForm next="/dashboard" />);
    await submitValid(user);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Incorrect email or password.'),
    );
    expect(replace).not.toHaveBeenCalled();
  });
  // shows a generic message for other supabase errors
  it('shows a generic message for other Supabase errors', async () => {
    // simulate an unexpected authentication error
    signInWithPassword.mockResolvedValue({
      error: { code: 'unexpected_failure' },
    });
    const user = userEvent.setup();
    render(<LoginForm next="/dashboard" />);
    await submitValid(user);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not log in. Please try again.',
      ),
    );
  });
  // handles a network failure
  it('handles a network failure', async () => {
    // simulate a failed network request
    signInWithPassword.mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(<LoginForm next="/dashboard" />);
    await submitValid(user);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Something went wrong. Please try again.',
      ),
    );
  });
  // disables the button while logging in
  it('disables the button while logging in', async () => {
    // keep the request pending while checking the loading state
    let finish!: (value: unknown) => void;
    signInWithPassword.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    );
    const user = userEvent.setup();
    render(<LoginForm next="/dashboard" />);
    await submitValid(user);

    expect(
      await screen.findByRole('button', { name: /signing in/i }),
    ).toBeDisabled();
    finish({ data: { session: {} }, error: null });
    await waitFor(() => expect(replace).toHaveBeenCalled());
  });

  it('keeps the user out of the app when profile repair fails', async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: {} },
      error: null,
    });
    ensureUser.mockRejectedValue(new Error('profile creation failed'));
    const user = userEvent.setup();
    render(<LoginForm next="/feed" />);
    await submitValid(user);

    await waitFor(() =>
      expect(signOut).toHaveBeenCalledWith({ scope: 'local' }),
    );
    expect(replace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      'Could not finish setting up your profile. Please sign in to try again.',
    );
  });

  it('does not provision or redirect without a session', async () => {
    signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    const user = userEvent.setup();
    render(<LoginForm next="/feed" />);
    await submitValid(user);

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(ensureUser).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
