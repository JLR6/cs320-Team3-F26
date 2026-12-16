import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FamilyChat } from './family-chat';

const m = vi.hoisted(() => {
  const orderMock = vi.fn();
  const eqMock = vi.fn(() => ({ order: orderMock }));
  const selectMock = vi.fn(() => ({ eq: eqMock }));
  const insertMock = vi.fn();
  const fromMock = vi.fn(() => ({ select: selectMock, insert: insertMock }));
  return {
    insertMock,
    fromMock,
    selectMock,
    eqMock,
    orderMock,
    chat: { props: null as RealtimeChatProps | null },
  };
});

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ from: m.fromMock }),
}));

vi.mock('@/components/realtime-chat', () => ({
  RealtimeChat: (props: RealtimeChatProps) => {
    m.chat.props = props;
    return <div data-testid="realtime-chat" />;
  },
}));

const createdAt = '2026-12-14T12:00:00.000Z';
const message = {
  id: 'message-1',
  user: { id: 'user-1', name: 'testuser' },
  content: 'Hello, world!',
  createdAt,
};

type RealtimeChatProps = {
  messages: (typeof message)[];
  roomName: string;
  username: string;
  userId: string;
  onMessage: (messages: (typeof message)[]) => void | Promise<void>;
};

const db = {
  message_id: 'message-1',
  user_id: 'user-1',
  message_string: 'Hello, world!',
  created_at: createdAt,
};

function renderFamilyChat() {
  return render(
    <FamilyChat
      familyId="family-1"
      userId="user-1"
      username="testuser"
      memberNames={{ 'user-1': 'testuser', 'user-2': 'otheruser' }}
    />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.insertMock.mockResolvedValue({ error: null });
});

describe('FamilyChat', () => {
  // maps stored family messages into the shared realtime message shape
  it('loads stored family messages', async () => {
    m.orderMock.mockResolvedValueOnce({ data: [db], error: null });
    renderFamilyChat();

    await waitFor(() => expect(getChatProps().messages).toEqual([message]));

    expect(m.fromMock).toHaveBeenCalledWith('family_messages');
    expect(m.selectMock).toHaveBeenCalledWith(
      'message_id, user_id, message_string, created_at',
    );
    expect(m.eqMock).toHaveBeenCalledWith('family_id', 'family-1');
    expect(m.orderMock).toHaveBeenCalledWith('created_at', { ascending: true });
    expect(getChatProps()).toMatchObject({
      roomName: 'family-family-1',
      username: 'testuser',
      userId: 'user-1',
    });
  });

  // treats database timestamps without an offset as the utc time they were saved from
  it('normalizes timezone-free stored timestamps to utc', async () => {
    m.orderMock.mockResolvedValueOnce({
      data: [{ ...db, created_at: '2026-12-14 12:00:00.000' }],
      error: null,
    });
    renderFamilyChat();

    await waitFor(() =>
      expect(getChatProps().messages[0]?.createdAt).toBe(
        '2026-12-14T12:00:00.000Z',
      ),
    );
  });

  // inserts only new messages created by the signed in family member
  it('persists new local messages once', async () => {
    m.orderMock.mockResolvedValueOnce({ data: [], error: null });
    renderFamilyChat();

    await waitFor(() => expect(getChatProps().messages).toEqual([]));
    await getChatProps().onMessage([
      message,
      {
        ...message,
        id: 'message-2',
        user: { id: 'user-2', name: 'otheruser' },
      },
    ]);

    expect(m.insertMock).toHaveBeenCalledWith([
      {
        message_id: 'message-1',
        family_id: 'family-1',
        user_id: 'user-1',
        message_string: 'Hello, world!',
        created_at: createdAt,
      },
    ]);

    await getChatProps().onMessage([message]);
    expect(m.insertMock).toHaveBeenCalledTimes(1);
  });

  // never rewrites stored history or persists another members messages
  it('skips stored and remote messages', async () => {
    m.orderMock.mockResolvedValueOnce({ data: [db], error: null });
    renderFamilyChat();

    await waitFor(() => expect(getChatProps().messages).toEqual([message]));
    await getChatProps().onMessage([
      message,
      {
        ...message,
        id: 'message-2',
        user: { id: 'user-2', name: 'otheruser' },
      },
    ]);

    expect(m.insertMock).not.toHaveBeenCalled();
  });

  // shows a readable error when the family message query is rejected
  it('reports a message loading failure', async () => {
    m.orderMock.mockResolvedValueOnce({
      data: null,
      error: new Error('offline'),
    });
    renderFamilyChat();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load family chat',
    );
  });
});

function getChatProps() {
  if (!m.chat.props) throw new Error('Chat props are not set');
  return m.chat.props;
}
