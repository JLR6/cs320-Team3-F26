import { describe, expect, it, vi } from 'vitest';

const { createBrowserClient } = vi.hoisted(() => ({
  createBrowserClient: vi.fn(),
}));
vi.mock('@supabase/ssr', () => ({ createBrowserClient }));

import { createClient } from './client';

describe('browser supabase client', () => {
  // creates the browser client with the public deployment credentials
  it('uses the configured public supabase credentials', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'public-key');
    const client = { auth: {} };
    createBrowserClient.mockReturnValue(client);

    expect(createClient()).toBe(client);
    expect(createBrowserClient).toHaveBeenCalledWith(
      'https://project.supabase.co',
      'public-key',
    );
  });
});
