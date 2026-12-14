import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { sendMessage, scrollToBottom, useRealtimeChat } = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  scrollToBottom: vi.fn(),
  useRealtimeChat: vi.fn(),
}));

vi.mock('@/hooks/use-chat-scroll', () => ({
  useChatScroll: () => ({ containerRef: vi.fn(), scrollToBottom }),
}));
vi.mock('@/hooks/use-realtime-chat', () => ({ useRealtimeChat }));
vi.mock('@/components/chat/presentation/chat-message', () => ({
  ChatMessageItem: ({
    message,
  }: {
    message: { content: string; user: { name: string } };
  }) => (
    <p>
      {message.content}
      <span>{message.user.name}</span>
    </p>
  ),
}));

import { RealtimeChat } from './realtime-chat';

const message = (
  id: string,
  content: string,
  createdAt: string,
  name = 'Ava',
) => ({
  id,
  content,
  createdAt,
  user: { name },
});

describe('RealtimeChat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useRealtimeChat.mockReturnValue({
      messages: [],
      sendMessage,
      isConnected: false,
    });
  });

  // explains that the room is empty while the realtime connection is unavailable
  it('shows an empty state and disables message entry while disconnected', () => {
    render(<RealtimeChat roomName="family-1" username="Ava" />);

    expect(
      screen.getByText('No messages yet. Start the conversation!'),
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Type a message...')).toBeDisabled();
  });

  // merges sorts and deduplicates stored and realtime messages before reporting them
  it('reports sorted unique messages and scrolls after they change', async () => {
    const onMessage = vi.fn();
    useRealtimeChat.mockReturnValue({
      isConnected: true,
      sendMessage,
      messages: [
        message('same', 'realtime copy', '2026-12-02T00:00:00Z'),
        message('later', 'later', '2026-12-03T00:00:00Z'),
      ],
    });
    render(
      <RealtimeChat
        roomName="family-1"
        username="Ava"
        onMessage={onMessage}
        messages={[
          message('same', 'stored copy', '2026-12-01T00:00:00Z'),
          message('early', 'early', '2026-12-01T12:00:00Z'),
        ]}
      />,
    );

    await waitFor(() =>
      expect(onMessage).toHaveBeenLastCalledWith([
        message('same', 'stored copy', '2026-12-01T00:00:00Z'),
        message('early', 'early', '2026-12-01T12:00:00Z'),
        message('later', 'later', '2026-12-03T00:00:00Z'),
      ]),
    );
    expect(scrollToBottom).toHaveBeenCalled();
    expect(screen.getByText('stored copy')).toBeInTheDocument();
    expect(screen.queryByText('realtime copy')).not.toBeInTheDocument();
  });

  // sends a trimmed message only when the room connection is ready
  it('sends connected messages and clears the composer', async () => {
    const user = userEvent.setup();
    useRealtimeChat.mockReturnValue({
      messages: [],
      sendMessage,
      isConnected: true,
    });
    render(<RealtimeChat roomName="family-1" username="Ava" />);

    const input = screen.getByPlaceholderText('Type a message...');
    await user.type(input, 'hello family');
    await user.click(screen.getByRole('button'));

    expect(sendMessage).toHaveBeenCalledWith('hello family');
    expect(input).toHaveValue('');
  });

  // renders the current family roster name instead of a stale broadcast name
  it('uses the roster name for a message with a member id', () => {
    useRealtimeChat.mockReturnValue({
      messages: [
        {
          ...message('member-message', 'hello', '2026-12-01T00:00:00Z'),
          user: { id: 'member-1', name: 'Old name' },
        },
      ],
      sendMessage,
      isConnected: true,
    });

    render(
      <RealtimeChat
        roomName="family-1"
        username="Ava"
        memberNames={{ 'member-1': 'Current name' }}
      />,
    );

    expect(screen.getByText('Current name')).toBeInTheDocument();
    expect(screen.queryByText('Old name')).not.toBeInTheDocument();
  });
});
