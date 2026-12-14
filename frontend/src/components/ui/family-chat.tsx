'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RealtimeChat } from '@/components/realtime-chat';
import { createClient } from '@/lib/supabase/client';
import { ChatMessage } from '@/hooks/use-realtime-chat';

const supabase = createClient();

function normalizeStoredTimestamp(timestamp: string): string {
  const value = timestamp.trim().replace(' ', 'T');
  return /(?:z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`;
}

export const FamilyChat = ({
  familyId,
  userId,
  username,
  memberNames,
}: {
  familyId: string;
  userId: string;
  username: string;
  memberNames: Record<string, string>;
}) => {
  const [initialMessages, setInitialMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState('');
  const storedMessageIds = useRef(new Set<string>());

  useEffect(() => {
    let cancelled = false;

    supabase
      .from('family_messages')
      .select('message_id, user_id, message_string, created_at')
      .eq('family_id', familyId)
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setError('Could not load family chat');
          return;
        }
        setError('');
        const messages =
          data?.map((message) => ({
            id: message.message_id,
            user: {
              id: message.user_id,
              name: memberNames[message.user_id] ?? 'Family member',
            },
            content: message.message_string,
            createdAt: normalizeStoredTimestamp(message.created_at),
          })) ?? [];
        storedMessageIds.current = new Set(
          messages.map((message) => message.id),
        );
        setInitialMessages(messages);
      });

    return () => {
      cancelled = true;
    };
  }, [familyId, memberNames]);

  const handleNewMessages = useCallback(
    async (messages: ChatMessage[]) => {
      const newMessages = messages.filter(
        (message) =>
          message.user.id === userId &&
          !storedMessageIds.current.has(message.id),
      );

      if (newMessages.length === 0) {
        return;
      }

      const { error } = await supabase.from('family_messages').insert(
        newMessages.map((message) => ({
          message_id: message.id,
          family_id: familyId,
          user_id: userId,
          message_string: message.content,
          created_at: message.createdAt,
        })),
      );
      if (error) {
        setError('Could not save chat message');
        return;
      }
      newMessages.forEach((message) =>
        storedMessageIds.current.add(message.id),
      );
    },
    [familyId, userId],
  );

  return (
    <div className="h-full min-h-0">
      {error && (
        <p role="alert" className="px-4 pt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <RealtimeChat
        roomName={`family-${familyId}`}
        username={username}
        userId={userId}
        memberNames={memberNames}
        onMessage={handleNewMessages}
        messages={initialMessages}
      />
    </div>
  );
};
