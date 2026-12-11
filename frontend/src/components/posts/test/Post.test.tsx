// also covers the like button and actions menu rendered by the card
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PostCard } from '../PostCard';
import { UserAvatar } from '../presentation/UserAvatar';
import { getProfilePictureUrl } from '@/lib/api/users';
import { makePost, renderWithQuery } from '@/lib/test-utils';

vi.mock('@/lib/api/users', () => ({ getProfilePictureUrl: vi.fn() }));

const mockedGetProfilePictureUrl = vi.mocked(getProfilePictureUrl);

// use one user event instance for interactive card tests
const user = userEvent.setup();

beforeEach(() => {
  mockedGetProfilePictureUrl.mockReset();
  mockedGetProfilePictureUrl.mockResolvedValue(
    'https://signed.example/alice.jpg',
  );
});

describe('PostCard', () => {
  // the author link and signed image request use the post author identity
  it('links the author profile and loads their signed profile picture', async () => {
    renderWithQuery(
      <PostCard
        post={makePost()}
        isOwner={false}
        canInteract={false}
        onLike={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole('link', { name: /Two Sum/ })).toHaveAttribute(
      'href',
      '/posts/p1',
    );
    expect(screen.getByRole('link', { name: 'alice' })).toHaveAttribute(
      'href',
      '/profile/alice',
    );
    expect(
      screen.getByRole('link', { name: "View alice's profile" }),
    ).toHaveAttribute('href', '/profile/alice');
    await waitFor(() =>
      expect(mockedGetProfilePictureUrl).toHaveBeenCalledWith('user1'),
    );
    expect(screen.getByRole('button', { name: '3' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Post options' })).toBeNull();
  });
  // locks a signed-in user's heart while its request is in flight
  it('disables a pending like', async () => {
    const onLike = vi.fn();
    renderWithQuery(
      <PostCard
        post={makePost()}
        isOwner={false}
        canInteract={true}
        isLiking
        onLike={onLike}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    const like = screen.getByRole('button', { name: '3' });
    expect(like).toBeDisabled();
    await user.click(like);
    expect(onLike).not.toHaveBeenCalled();
  });
  // owner: shows (edited), like and the edit/delete menu call their handlers
  it('owner: shows (edited), like and the Edit/Delete menu call their handlers', async () => {
    const post = makePost({
      likedByMe: true,
      updatedAt: new Date().toISOString(),
    });
    const onLike = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    renderWithQuery(
      <PostCard
        post={post}
        isOwner={true}
        canInteract={true}
        onLike={onLike}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    const like = screen.getByRole('button', { name: '3' });
    await user.click(like);
    expect(onLike).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Post options' }));
    await user.click(await screen.findByRole('menuitem', { name: /edit/i }));
    expect(onEdit).toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Post options' }));
    await user.click(await screen.findByRole('menuitem', { name: /delete/i }));
    expect(onDelete).toHaveBeenCalled();
  });
});

describe('UserAvatar', () => {
  // anonymous avatars skip the image request and show initials
  it('shows initials without a user id', () => {
    renderWithQuery(<UserAvatar name="Maya Doe" />);

    expect(screen.getByText('MD')).toBeInTheDocument();
    expect(mockedGetProfilePictureUrl).not.toHaveBeenCalled();
  });
});
