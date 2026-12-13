import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from './route';

const { exchangeCodeForSession, signOut, ensureUser } = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  signOut: vi.fn(),
  ensureUser: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession, signOut } }),
}));
vi.mock('@/lib/auth/ensure-user', () => ({ ensureUser }));

const session = { access_token: 'confirmation-token' };
const run = (query: string) =>
  GET(new NextRequest(`http://localhost:3000/callback${query}`));

describe('auth callback', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    exchangeCodeForSession.mockResolvedValue({
      data: { session },
      error: null,
    });
    signOut.mockResolvedValue({ error: null });
    ensureUser.mockResolvedValue(undefined);
  });

  it('creates the application profile after confirmation and before redirecting', async () => {
    let finish!: () => void;
    ensureUser.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const response = run('?code=confirmation-code&next=/profile');
    await vi.waitFor(() =>
      expect(ensureUser).toHaveBeenCalledWith(expect.anything(), session),
    );
    let redirected = false;
    void response.then(() => {
      redirected = true;
    });
    await Promise.resolve();
    expect(redirected).toBe(false);
    finish();
    expect((await response).headers.get('location')).toBe(
      'http://localhost:3000/profile',
    );
    expect(exchangeCodeForSession).toHaveBeenCalledWith('confirmation-code');
  });

  it('signs out and sends the user to login to retry failed setup', async () => {
    ensureUser.mockRejectedValue(new Error('API unavailable'));
    const response = await run('?code=confirmation-code&next=/profile');
    const location = new URL(response.headers.get('location')!);
    expect(location.pathname).toBe('/login');
    expect(location.searchParams.get('error')).toBe('profile_setup_failed');
    expect(location.searchParams.get('next')).toBe('/profile');
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('rejects an invalid confirmation code without creating a profile', async () => {
    exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { message: 'expired' },
    });
    const response = await run('?code=expired');
    expect(response.headers.get('location')).toContain(
      '/login?error=auth_callback_failed',
    );
    expect(ensureUser).not.toHaveBeenCalled();
  });

  it('does not create a profile without a code', async () => {
    const response = await run('');
    expect(response.headers.get('location')).toContain(
      '/login?error=auth_callback_failed',
    );
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(ensureUser).not.toHaveBeenCalled();
  });

  it('keeps external redirects local', async () => {
    const response = await run(
      '?code=confirmation-code&next=https://external.test',
    );
    expect(response.headers.get('location')).toBe('http://localhost:3000/feed');
  });

  it('allows password recovery even when the account needs a profile', async () => {
    const response = await run('?code=recovery-code&next=/passReset');
    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/passReset',
    );
    expect(ensureUser).not.toHaveBeenCalled();
  });
});
