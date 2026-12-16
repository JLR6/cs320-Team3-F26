'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { usePostActions, usePostLike } from '@/hooks/use-posts';
import { errorMessage } from '@/lib/utils';
import type { Post, PostInput } from '@/types/post';
import { DeletePostDialog } from './DeletePostDialog';
import { PostCard } from './PostCard';
import { PostFormDialog } from './PostFormDialog';

type Props = {
  posts?: Post[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore: () => Promise<unknown>;
  emptyMessage: string;
  userId?: string | null;
};

// Shared feed body for the main feed and profile pages. It owns post actions so
// either surface always edits, deletes, and likes through the same cache paths.
export function PostList({
  posts,
  isPending,
  isError,
  error,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  emptyMessage,
  userId,
}: Props) {
  const [editing, setEditing] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState<Post | null>(null);
  const { update, remove } = usePostActions();
  const like = usePostLike();

  async function handleEdit(input: PostInput) {
    await update.mutateAsync({ id: editing!.id, input });
    toast.success('Post updated');
  }

  function handleDelete() {
    remove.mutate(deleting!.id, {
      onSuccess: () => toast.success('Post deleted'),
      onError: (cause) =>
        toast.error(errorMessage(cause, "Couldn't delete the post")),
    });
    setDeleting(null);
  }

  function handleLike(post: Post) {
    like.mutate(post, {
      onError: (cause) =>
        toast.error(errorMessage(cause, "Couldn't update the like")),
    });
  }

  async function handleLoadMore() {
    try {
      await onLoadMore();
    } catch (cause) {
      toast.error(errorMessage(cause, "Couldn't load more posts"));
    }
  }

  if (isPending) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Loading posts...
      </p>
    );
  }
  if (isError) {
    return (
      <p role="alert" className="py-10 text-center text-sm text-destructive">
        {errorMessage(error, "Couldn't load posts")}
      </p>
    );
  }
  if (!posts?.length) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          isOwner={post.author.id === userId}
          canInteract={Boolean(userId)}
          isLiking={like.isPending}
          onLike={() => handleLike(post)}
          onEdit={() => setEditing(post)}
          onDelete={() => setDeleting(post)}
        />
      ))}
      {hasNextPage ? (
        <div className="flex justify-center py-4">
          <Button
            variant="secondary"
            onClick={handleLoadMore}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? 'Loading...' : 'Load more'}
          </Button>
        </div>
      ) : (
        <p className="py-6 text-center text-xs text-muted-foreground">
          You&apos;ve reached the end of your feed
        </p>
      )}

      <PostFormDialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        post={editing ?? undefined}
        onSubmit={handleEdit}
      />
      <DeletePostDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
