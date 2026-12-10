import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from './Settings';
import { toast } from 'sonner';
// import { useUser } from '@/hooks/use-user';

// test data
const testAuthUser = {
  id: '111-111',
  aud: 'authenticated',
  created_at: '00:00:00',
  email: 'testuser01@example.com',
  user_metadata: { username: 'testuser', leetcode_id: 'leetcodetestuser' },
  app_metadata: {},
};

const { useUser, updateUser, replace, refresh, maybeSingle, deleteUser } =
  vi.hoisted(() => ({
    // control authentication and navigation calls in each test
    useUser: vi.fn(),
    updateUser: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    maybeSingle: vi.fn(),
    deleteUser: vi.fn(),
  }));

// keep external services isolated from the form tests
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/use-user', () => ({
  useUser: useUser,
}));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { updateUser },
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle,
        })),
      })),
    })),
  }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
}));
vi.mock('@/lib/api/users', () => ({
  deleteUser: deleteUser,
}));

describe('Settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUser.mockReturnValue(testAuthUser);
    updateUser.mockResolvedValue({ error: null });
  });

  it('gets and updates username', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Username' }));

    // checking rendered dialog
    expect(await screen.findByText('Update Your Username')).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Enter Username');
    expect(input).toHaveValue('testuser');

    // updating
    await user.clear(input);
    await user.type(input, 'user01');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking success
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Username updated!'),
    );
    expect(updateUser).toHaveBeenCalledWith({ data: { username: 'user01' } });
  });

  it('handles empty username', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Username' }));
    const input = await screen.findByPlaceholderText('Enter Username');

    // updating
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Username is required',
    );
  });

  it('handles username update failure', async () => {
    updateUser.mockResolvedValue({
      error: { code: 'uh_oh', message: 'Failed to update' },
    });

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Username' }));
    const input = await screen.findByPlaceholderText('Enter Username');

    // updating
    await user.clear(input);
    await user.type(input, 'user01');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to update',
    );
  });

  it('handles username update error', async () => {
    updateUser.mockRejectedValue(new Error('uh-oh'));

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Username' }));
    const input = await screen.findByPlaceholderText('Enter Username');

    // updating
    await user.clear(input);
    await user.type(input, 'user01');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });

  it('gets and updates email', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Email' }));

    // checking rendered dialog
    expect(await screen.findByText('Update Your Email')).toBeInTheDocument();
    const input = screen.getByPlaceholderText('Enter Email');
    expect(input).toHaveValue('testuser01@example.com');

    // updating
    await user.clear(input);
    await user.type(input, 'user01@email.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking success
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Email updated!'),
    );
    expect(updateUser).toHaveBeenCalledWith({ email: 'user01@email.com' });
  });

  it('handles duplicate emails', async () => {
    maybeSingle.mockResolvedValue({ data: testAuthUser, error: null });

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Email' }));
    const input = await screen.findByPlaceholderText('Enter Email');

    // updating
    await user.clear(input);
    await user.type(input, 'user01@email.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
  });

  it('handles email check error', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: 'uh-oh!' } });

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Email' }));
    const input = await screen.findByPlaceholderText('Enter Email');

    // updating
    await user.clear(input);
    await user.type(input, 'user01@email.com');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not check email availability. Please try again.',
    );
  });

  it('gets and updates leetcode id', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'LeetCode ID' }));

    // checking rendered dialog
    expect(screen.getByText('Update Your LeetCode ID')).toBeInTheDocument();
    const input = await screen.findByPlaceholderText('Enter LeetCode ID');
    expect(input).toHaveValue('leetcodetestuser');

    // updating
    await user.clear(input);
    await user.type(input, 'leetcodeuser01');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking success
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('LeetCode ID updated!'),
    );
    expect(updateUser).toHaveBeenCalledWith({
      data: { leetcode_id: 'leetcodeuser01' },
    });
  });

  it('updates password', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Password' }));

    // checking rendered dialog
    expect(screen.getByText('Update Your Password')).toBeInTheDocument();
    const input = await screen.findByPlaceholderText('Enter Password');

    // updating
    await user.type(input, 'testpassword');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    // checking success
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Password updated!'),
    );
    expect(updateUser).toHaveBeenCalledWith({ password: 'testpassword' });
  });

  it('deletes account', async () => {
    deleteUser.mockResolvedValue(undefined);

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));

    // checking rendered dialog
    expect(await screen.findByText('Delete Account?')).toBeInTheDocument();
    const input = screen.getByPlaceholderText(
      'Type "delete account" to proceed',
    );

    // deleting
    await user.type(input, 'delete account');
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));

    // checking success
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Account deleted'),
    );
    expect(deleteUser).toHaveBeenCalledWith('111-111');
  });

  it('does not delete account without confirmation', async () => {
    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));
    const input = await screen.findByPlaceholderText(
      'Type "delete account" to proceed',
    );

    // deleting
    await user.type(input, 'no');
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please type the exact phrase to proceed',
    );
  });

  it('does not delete account without auth', async () => {
    useUser.mockReturnValue(null);

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));
    const input = await screen.findByPlaceholderText(
      'Type "delete account" to proceed',
    );

    // deleting
    await user.type(input, 'delete account');
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please log in to delete your account',
    );
  });

  it('handles delete user error', async () => {
    deleteUser.mockRejectedValue(new Error('uh-oh'));

    const user = userEvent.setup();
    render(<Settings />);
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));
    const input = await screen.findByPlaceholderText(
      'Type "delete account" to proceed',
    );

    // deleting
    await user.type(input, 'delete account');
    await user.click(screen.getByRole('button', { name: 'Delete Account' }));

    // checking rejection
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });
});
