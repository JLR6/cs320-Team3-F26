import { beforeEach, describe, expect, it, vi } from 'vitest';

type Cookie = { name: string; value: string; options?: object };
const { createServerClient, getClaims, next, redirect } = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getClaims: vi.fn(),
  next: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@supabase/ssr', () => ({ createServerClient }));
vi.mock('next/server', () => ({
  NextResponse: { next, redirect },
}));

import { updateSession } from './middleware';

const request = (pathname: string) => {
  const nextUrl = {
    pathname,
    clone: () => ({ pathname, toString: () => `https://app.test${pathname}` }),
  };
  return { cookies: { getAll: vi.fn(() => []), set: vi.fn() }, nextUrl };
};

describe('middleware session updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    next.mockImplementation(() => ({ cookies: { set: vi.fn() } }));
    redirect.mockImplementation((url) => ({
      redirect: url,
      cookies: { set: vi.fn() },
    }));
    createServerClient.mockImplementation(
      (
        _url: string,
        _key: string,
        options: { cookies: { setAll: (cookies: Cookie[]) => void } },
      ) => ({
        auth: { getClaims },
        options,
      }),
    );
  });

  // redirects anonymous visitors from private routes to login
  it('redirects anonymous visitors from private routes', async () => {
    getClaims.mockResolvedValue({ data: { claims: null } });
    const req = request('/family/family-1');

    const response = await updateSession(req as never);

    expect(response).toEqual(
      expect.objectContaining({
        redirect: expect.objectContaining({ pathname: '/auth/login' }),
      }),
    );
  });

  // keeps authenticated visitors on their requested route and forwards refreshed cookies
  it('keeps authenticated visitors on the requested route', async () => {
    getClaims.mockImplementation(async () => {
      const [, , options] = createServerClient.mock.calls[0];
      options.cookies.setAll([{ name: 'sb-token', value: 'fresh' }]);
      return { data: { claims: { sub: 'user-1' } } };
    });
    const req = request('/family/family-1');

    const response = await updateSession(req as never);

    expect(response).toEqual(
      expect.objectContaining({ cookies: expect.anything() }),
    );
    expect(req.cookies.set).toHaveBeenCalledWith('sb-token', 'fresh');
  });
});
