import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Session } from '@supabase/supabase-js';
import { ensureUser } from './ensure-user';

const { createUser } = vi.hoisted(() => ({ createUser: vi.fn() }));
vi.mock('@/lib/api/users', () => ({ createUser }));

const session: Session = {
  access_token: 'signup-token',
  refresh_token: 'refresh-token',
  token_type: 'bearer',
  expires_in: 3600,
  user: {
    id: 'auth-user-id',
    email: 'alex@example.com',
    user_metadata: { username: 'alex_dev', leetcode_username: 'alex_lc' },
    app_metadata: {},
    aud: 'authenticated',
    created_at: '',
  },
};

// Use the real query builder to check that lookups use the authenticated ID.
const supabase = createClient('http://supabase.test', 'anon-key', {
  auth: { persistSession: false, autoRefreshToken: false },
});
const fetchMock = vi.fn();
const profile = { user_id: session.user.id };

describe('ensureUser', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockImplementation(async () => Response.json([]));
    createUser.mockResolvedValue(profile);
  });

  it('creates a missing profile from signup metadata using the session token', async () => {
    await ensureUser(supabase, session);
    const lookup = new URL(fetchMock.mock.calls[0][0]);
    expect(lookup.pathname).toBe('/rest/v1/users');
    expect(lookup.searchParams.get('user_id')).toBe('eq.auth-user-id');
    expect(createUser).toHaveBeenCalledWith(
      { username: 'alex_dev', email: 'alex@example.com' },
      'signup-token',
    );
  });

  it('preserves existing profiles on subsequent logins', async () => {
    fetchMock.mockResolvedValue(Response.json([profile]));
    await ensureUser(supabase, session);
    expect(createUser).not.toHaveBeenCalled();
  });

  it('does not create a profile if its existence could not be checked', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ message: 'unavailable' }, { status: 503 }),
    );
    await expect(ensureUser(supabase, session)).rejects.toBeDefined();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('requires the account username instead of inventing one', async () => {
    await expect(
      ensureUser(supabase, {
        ...session,
        user: { ...session.user, user_metadata: {} },
      }),
    ).rejects.toThrow('missing the username or email');
    expect(createUser).not.toHaveBeenCalled();
  });

  it('propagates profile creation failures when no row was saved', async () => {
    const error = new Error('insert denied');
    createUser.mockRejectedValue(error);
    await expect(ensureUser(supabase, session)).rejects.toBe(error);
  });

  it('accepts a profile created concurrently or after a lost response', async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([profile]));
    createUser.mockRejectedValue(new Error('duplicate user_id'));
    await expect(ensureUser(supabase, session)).resolves.toBeUndefined();
    expect(createUser).toHaveBeenCalledTimes(1);
  });
});
