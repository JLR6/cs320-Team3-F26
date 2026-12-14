import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PostList } from './PostList';
import { makePost } from '@/lib/test-utils';
import type { PostInput } from '@/types/post';

const { update, remove, like, toastSuccess, toastError } = vi.hoisted(() => ({
  update: { mutateAsync: vi.fn() },
  remove: { mutate: vi.fn() },
  like: { mutate: vi.fn(), isPending: false },
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/hooks/use-posts', () => ({
  usePostActions: () => ({ update, remove }),
  usePostLike: () => like,
}));
vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError },
}));
vi.mock('./PostCard', () => ({
  PostCard: ({
    post,
    onLike,
    onEdit,
    onDelete,
  }: {
    post: { id: string };
    onLike: () => void;
    onEdit: () => void;
    onDelete: () => void;
  }) => (
    <article>
      {post.id}
      <button onClick={onLike}>like {post.id}</button>
      <button onClick={onEdit}>edit {post.id}</button>
      <button onClick={onDelete}>delete {post.id}</button>
    </article>
  ),
}));
vi.mock('./PostFormDialog', () => ({
  PostFormDialog: ({
    open,
    onOpenChange,
    onSubmit,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (input: PostInput) => Promise<void>;
  }) =>
    open ? (
      <>
        <button
          onClick={() =>
            void onSubmit({
              problemNumber: 1,
              description: 'Edited post',
              solutionUrl: '',
              timeComplexity: 'O(n)',
            })
          }
        >
          save edit
        </button>
        <button onClick={() => onOpenChange(false)}>close edit</button>
      </>
    ) : null,
}));
vi.mock('./DeletePostDialog', () => ({
  DeletePostDialog: ({
    open,
    onOpenChange,
    onConfirm,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
  }) =>
    open ? (
      <>
        <button onClick={onConfirm}>confirm delete</button>
        <button onClick={() => onOpenChange(false)}>close delete</button>
      </>
    ) : null,
}));

const renderList = (overrides: Partial<Parameters<typeof PostList>[0]> = {}) =>
  render(
    <PostList
      posts={[makePost()]}
      isPending={false}
      isError={false}
      error={null}
      emptyMessage="No posts yet."
      userId="user1"
      onLoadMore={async () => undefined}
      {...overrides}
    />,
  );

describe('PostList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    update.mutateAsync.mockResolvedValue(undefined);
  });

  // keeps loading errors and empty results consistent across every post surface
  it('shows loading error and empty states', () => {
    const { rerender } = renderList({ isPending: true });
    expect(screen.getByText('Loading posts...')).toBeInTheDocument();

    rerender(
      <PostList
        posts={[]}
        isPending={false}
        isError
        error={new Error('offline')}
        emptyMessage="No posts yet."
        onLoadMore={async () => undefined}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't load posts");

    rerender(
      <PostList
        posts={[]}
        isPending={false}
        isError={false}
        error={null}
        emptyMessage="No posts yet."
        onLoadMore={async () => undefined}
      />,
    );
    expect(screen.getByText('No posts yet.')).toBeInTheDocument();
  });

  // renders the shared cards and exposes the normal pagination boundary
  it('renders cards and the end of the feed', () => {
    renderList();
    expect(screen.getByText('p1')).toBeInTheDocument();
    expect(
      screen.getByText("You've reached the end of your feed"),
    ).toBeInTheDocument();
  });

  // forwards load more requests and presents their failure without losing cards
  it('loads more posts and reports a load failure', async () => {
    const user = userEvent.setup();
    const load = vi.fn().mockResolvedValue(undefined);
    const { rerender } = renderList({ hasNextPage: true, onLoadMore: load });

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(load).toHaveBeenCalledOnce();

    const failure = vi.fn().mockRejectedValue(new Error('offline'));
    rerender(
      <PostList
        posts={[makePost()]}
        isPending={false}
        isError={false}
        error={null}
        emptyMessage="No posts yet."
        hasNextPage
        onLoadMore={failure}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(toastError).toHaveBeenCalledWith("Couldn't load more posts");
  });

  // sends likes edits and deletes through the shared mutations for any feed
  it('performs post actions', async () => {
    const user = userEvent.setup();
    remove.mutate.mockImplementation((_id, options) => options.onSuccess());
    renderList();

    await user.click(screen.getByRole('button', { name: 'like p1' }));
    expect(like.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
      expect.anything(),
    );

    await user.click(screen.getByRole('button', { name: 'edit p1' }));
    await user.click(screen.getByRole('button', { name: 'save edit' }));
    expect(update.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'p1' }),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Post updated');

    await user.click(screen.getByRole('button', { name: 'delete p1' }));
    await user.click(screen.getByRole('button', { name: 'confirm delete' }));
    expect(remove.mutate).toHaveBeenCalledWith('p1', expect.anything());
    expect(toastSuccess).toHaveBeenCalledWith('Post deleted');
  });

  // disables pagination while loading and reports post action errors
  it('disables pagination and reports post action errors', async () => {
    const user = userEvent.setup();
    remove.mutate.mockImplementation((_id, options) =>
      options.onError(new Error('offline')),
    );
    renderList({ hasNextPage: true, isFetchingNextPage: true });

    expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'like p1' }));
    const likeOptions = like.mutate.mock.calls[0][1] as {
      onError: (error: Error) => void;
    };
    likeOptions.onError(new Error('offline'));
    expect(toastError).toHaveBeenCalledWith("Couldn't update the like");

    await user.click(screen.getByRole('button', { name: 'delete p1' }));
    await user.click(screen.getByRole('button', { name: 'confirm delete' }));
    expect(toastError).toHaveBeenCalledWith("Couldn't delete the post");
  });

  // clears selection when either shared post dialog is dismissed
  it('closes selected post dialogs', async () => {
    const user = userEvent.setup();
    renderList();

    await user.click(screen.getByRole('button', { name: 'edit p1' }));
    await user.click(screen.getByRole('button', { name: 'close edit' }));
    expect(screen.queryByRole('button', { name: 'save edit' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'delete p1' }));
    await user.click(screen.getByRole('button', { name: 'close delete' }));
    expect(screen.queryByRole('button', { name: 'confirm delete' })).toBeNull();
  });
});
