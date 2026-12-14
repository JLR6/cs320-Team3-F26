import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCurrentUserId } from '@/hooks/use-current-user-id';
import { useFollowing } from '@/hooks/use-following';
import FollowingPage from './FollowingPage';

vi.mock('@/hooks/use-current-user-id', () => ({ useCurrentUserId: vi.fn() }));
vi.mock('@/hooks/use-following', () => ({ useFollowing: vi.fn() }));
vi.mock('@/components/profile/ProfileAvatar', () => ({
  ProfileAvatar: ({ name }: { name: string }) => <span>{name} avatar</span>,
}));

const unfollow = { mutate: vi.fn(), isPending: false, variables: undefined };

describe('FollowingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useCurrentUserId).mockReturnValue({
      data: 'current-user',
      isPending: false,
    } as ReturnType<typeof useCurrentUserId>);
    vi.mocked(useFollowing).mockReturnValue({
      following: { data: [], isPending: false, isError: false },
      follow: {} as never,
      unfollow,
    } as unknown as ReturnType<typeof useFollowing>);
  });

  // shows progress while the signed in user is still loading
  it('shows the loading state', () => {
    vi.mocked(useCurrentUserId).mockReturnValue({
      data: undefined,
      isPending: true,
    } as ReturnType<typeof useCurrentUserId>);
    render(<FollowingPage />);

    expect(
      screen.getByText('Loading your following list…'),
    ).toBeInTheDocument();
  });

  // sends signed out visitors to login before requesting following data
  it('explains that signed out visitors need to log in', () => {
    vi.mocked(useCurrentUserId).mockReturnValue({
      data: null,
      isPending: false,
    } as ReturnType<typeof useCurrentUserId>);
    render(<FollowingPage />);

    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(useFollowing).toHaveBeenCalledWith(null);
  });

  // explains empty and failed following lists clearly
  it('shows empty and error states for the following list', () => {
    const { rerender } = render(<FollowingPage />);
    expect(screen.getByText(/aren't following anyone yet/)).toBeInTheDocument();

    vi.mocked(useFollowing).mockReturnValue({
      following: { data: undefined, isPending: false, isError: true },
      follow: {} as never,
      unfollow,
    } as unknown as ReturnType<typeof useFollowing>);
    rerender(<FollowingPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load who you follow",
    );
  });

  // lists followed users with profile routes and their most recent activity
  it('shows followed users and their profile links', () => {
    vi.mocked(useFollowing).mockReturnValue({
      following: {
        data: [
          {
            user_id: 'user-2',
            username: 'Ava Example',
            profile_picture: null,
            last_posted_at: null,
          },
        ],
        isPending: false,
        isError: false,
      },
      follow: {} as never,
      unfollow,
    } as unknown as ReturnType<typeof useFollowing>);
    render(<FollowingPage />);

    expect(screen.getByRole('link', { name: 'Ava Example' })).toHaveAttribute(
      'href',
      '/profile/Ava%20Example',
    );
    expect(screen.getByText('No posts')).toBeInTheDocument();
  });

  // sends the selected users id to the unfollow mutation
  it('unfollows the selected user', async () => {
    const user = userEvent.setup();
    vi.mocked(useFollowing).mockReturnValue({
      following: {
        data: [
          {
            user_id: 'user-2',
            username: 'Ava Example',
            profile_picture: null,
            last_posted_at: null,
          },
        ],
        isPending: false,
        isError: false,
      },
      follow: {} as never,
      unfollow,
    } as unknown as ReturnType<typeof useFollowing>);
    render(<FollowingPage />);

    await user.click(screen.getByRole('button', { name: 'Unfollow' }));

    expect(unfollow.mutate).toHaveBeenCalledWith('user-2');
  });
});
