'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { timeAgo } from '@/lib/utils';
import type { PostComment } from '@/types/post';

// props are like parameters
interface CommentSectionProps {
  comments: PostComment[];
  onAdd: (content: string) => Promise<void> | void;
  canComment: boolean; // false for logged-out users
}

export function CommentSection({
  comments,
  onAdd,
  canComment,
}: CommentSectionProps) {
  // TODO might be more effective to just save at the end instead of every change in the input box
  const [text, setText] = useState(''); // updates on every new input

  // when comment is submitted, do appropriate logic of adding comment
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    await onAdd(text.trim());
    setText('');
  }

  return (
    <div className="space-y-3 border-t pt-3">
      {comments.length === 0 && (
        <p className="text-sm text-muted-foreground">No comments yet.</p>
      )}
      {
        onSuccess: () => setEditing(false),
        onError: (e) =>
          toast.error(errorMessage(e, "Couldn't save the comment")),
      },
    );
  }

  function del() {
    remove.mutate(comment.id, {
      onError: (e) =>
        toast.error(
          // the backend refuses to delete a comment that still has likes
          e instanceof ApiError && e.status === 409
            ? "This comment has likes, so it can't be deleted"
            : errorMessage(e, "Couldn't delete the comment"),
        ),
    });
  }

  function cancelEdit() {
    setDraft(comment.content); // throw away unsaved changes
    setEditing(false);
  }

  return (
    <div className="flex gap-3">
      <UserAvatar
        name={comment.author.username}
        avatarUrl={comment.author.avatarUrl}
        className="size-8"
      />
      <div className="flex-1 rounded-xl bg-muted/60 p-3 text-sm">
        <p>
          <span className="font-semibold">{comment.author.username}</span>{' '}
          <span className="text-xs text-muted-foreground">
            • {timeAgo(comment.createdAt)}
            {edited && ' (edited)'}
          </span>
        </p>

        {editing ? (
          <div className="mt-1 space-y-2">
            <Textarea
              aria-label="Edit comment"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={cancelEdit}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={save}
                disabled={!draft.trim() || update.isPending}
              >
                Save
              </Button>
            </div>
          </div>
        ))
      }
      {canComment ? (
        <form onSubmit={submit} className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a comment..."
          />
          <Button type="submit" size="sm">
            Post
          </Button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">Log in to comment.</p>
      )}
    </div>
  );
}
