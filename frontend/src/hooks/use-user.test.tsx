import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useUser } from './use-user';

const { getUser, onAuthStateChange, unsubscribe } = vi.hoisted(() => ({
  getUser: vi.fn(),
  onAuthStateChange: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      getUser,
      onAuthStateChange,
    },
  }),
}));

describe('useUser', () => {
  // loads the signed in user and keeps listening for later auth changes
  it('returns the initial user and updates after an auth event', async () => {
    const initialUser = { id: 'first-user' };
    const updatedUser = { id: 'second-user' };
    let listener!: (
      _event: string,
      session: { user: typeof updatedUser },
    ) => void;
    getUser.mockResolvedValue({ data: { user: initialUser } });
    onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe } } };
    });

    const { result, unmount } = renderHook(() => useUser());

    await waitFor(() => expect(result.current).toEqual(initialUser));
    listener('SIGNED_IN', { user: updatedUser });
    await waitFor(() => expect(result.current).toEqual(updatedUser));

    unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  // clears the current user when the auth session is removed
  it('returns null after a signed out event', async () => {
    let listener!: (_event: string, session: null) => void;
    getUser.mockResolvedValue({ data: { user: { id: 'user' } } });
    onAuthStateChange.mockImplementation((callback) => {
      listener = callback;
      return { data: { subscription: { unsubscribe } } };
    });

    const { result } = renderHook(() => useUser());

    await waitFor(() => expect(result.current).toEqual({ id: 'user' }));
    listener('SIGNED_OUT', null);
    await waitFor(() => expect(result.current).toBeNull());
  });
});
