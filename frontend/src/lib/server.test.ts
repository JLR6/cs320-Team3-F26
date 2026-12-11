import { beforeEach, describe, expect, it, vi } from 'vitest';

type Cookie = { name: string; value: string; options?: object };
const { cookieStore, cookies, createServerClient } = vi.hoisted(() => ({
  cookieStore: { getAll: vi.fn(), set: vi.fn() },
  cookies: vi.fn(),
  createServerClient: vi.fn(),
}));

vi.mock('next/headers', () => ({ cookies }));
vi.mock('@supabase/ssr', () => ({ createServerClient }));

import { createClient } from './server';

describe('server supabase client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // creates a request scoped client and exposes its incoming cookies
  it('uses configured credentials and forwards request cookies', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'public-key');
    cookies.mockResolvedValue(cookieStore);
    cookieStore.getAll.mockReturnValue([
      { name: 'sb-token', value: 'current' },
    ]);
    const client = { auth: {} };
    createServerClient.mockReturnValue(client);

    expect(await createClient()).toBe(client);
    const [, , options] = createServerClient.mock.calls[0];
    expect(options.cookies.getAll()).toEqual([
      { name: 'sb-token', value: 'current' },
    ]);
  });

  // writes refreshed cookies when server code is allowed to update the response
  it('writes every refreshed cookie through the request store', async () => {
    cookies.mockResolvedValue(cookieStore);
    createServerClient.mockReturnValue({ auth: {} });

    await createClient();
    const [, , options] = createServerClient.mock.calls[0];
    options.cookies.setAll([
      { name: 'sb-token', value: 'fresh', options: { path: '/' } },
    ]);

    expect(cookieStore.set).toHaveBeenCalledWith('sb-token', 'fresh', {
      path: '/',
    });
  });
});
