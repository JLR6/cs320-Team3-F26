import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { channel, createClient, removeChannel } = vi.hoisted(() => ({
  channel: { on: vi.fn(), subscribe: vi.fn(), send: vi.fn() },
  createClient: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock('@/lib/supabase/client', () => ({ createClient }));

import { useRealtimeChat } from './use-realtime-chat';

describe('useRealtimeChat', () => {
  let broadcast!: (payload: { payload: unknown }) => void;
  let subscription!: (status: string) => void;

  beforeEach(() => {
    vi.clearAllMocks();
    createClient.mockReturnValue({
      channel: vi.fn(() => channel),
      removeChannel,
    });
    channel.on.mockImplementation(
      (
        _type: string,
        _config: unknown,
        callback: (payload: { payload: unknown }) => void,
      ) => {
        broadcast = callback;
        return channel;
      },
    );
    channel.subscribe.mockImplementation(
      (callback: (status: string) => void) => {
        subscription = callback;
        return channel;
      },
    );
    vi.stubGlobal('crypto', { randomUUID: () => 'new-message' });
  });

  // receives broadcast messages after joining the requested family room
  it('connects to the room and stores broadcast messages', async () => {
    const { result } = renderHook(() =>
      useRealtimeChat({ roomName: 'family-1', username: 'Ava' }),
    );

    await act(async () => subscription('SUBSCRIBED'));
    await act(async () =>
      broadcast({
        payload: {
          id: 'remote-message',
          content: 'welcome',
          user: { name: 'Noah' },
          createdAt: '2026-12-01T00:00:00Z',
        },
      }),
    );

    await waitFor(() => expect(result.current.isConnected).toBe(true));
    expect(result.current.messages).toEqual([
      {
        id: 'remote-message',
        content: 'welcome',
        user: { name: 'Noah' },
        createdAt: '2026-12-01T00:00:00Z',
      },
    ]);
  });

  // sends an optimistic message only after the room subscription succeeds
  it('adds and broadcasts a connected users message', async () => {
    const { result } = renderHook(() =>
      useRealtimeChat({ roomName: 'family-1', username: 'Ava' }),
    );
    await act(async () => subscription('SUBSCRIBED'));

    await act(async () => result.current.sendMessage('hello'));

    expect(result.current.messages).toHaveLength(1);
    expect(channel.send).toHaveBeenCalledWith({
      type: 'broadcast',
      event: 'message',
      payload: expect.objectContaining({
        id: 'new-message',
        content: 'hello',
        user: { name: 'Ava' },
      }),
    });
  });

  // avoids sending before connection and releases the room when unmounted
  it('waits for connection and cleans up the room', async () => {
    const { result, unmount } = renderHook(() =>
      useRealtimeChat({ roomName: 'family-1', username: 'Ava' }),
    );

    await act(async () => result.current.sendMessage('wait'));
    expect(channel.send).not.toHaveBeenCalled();
    unmount();
    expect(removeChannel).toHaveBeenCalledWith(channel);
  });
});
