'use client';

import Link from 'next/link';
import { useCurrentUserId } from '@/hooks/use-current-user-id';
import { useFollowing } from '@/hooks/use-following';
import { postedLabel } from '@/lib/profile';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';

export default function FollowingPage() {
  const me = useCurrentUserId();
  const following = useFollowing(me.data);
  const users = following.following.data;

  if (me.isPending || (me.data && following.following.isPending)) {
    return (
      <p className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted-foreground">
        Loading your following list…
      </p>
    );
  }
  if (!me.data) {
    return (
      <p className="mx-auto max-w-3xl px-4 py-10 text-sm text-muted-foreground">
        <Link href="/login" className="font-semibold text-primary">
          Log in
        </Link>{' '}
        to see who you follow.
      </p>
    );
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-7 border-b border-border pb-6">
        <h1 className="text-3xl font-bold tracking-tight">Following</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {users ? `${users.length} people you follow` : 'People you follow'}
        </p>
      </header>

      {following.following.isError && (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t load who you follow. Please try again.
        </p>
      )}
      {users?.length === 0 && (
        <p className="text-sm text-muted-foreground">
          You aren&apos;t following anyone yet. Visit someone&apos;s profile to
          follow them.
        </p>
      )}
      {users && users.length > 0 && (
        <ul aria-label="People you follow" className="space-y-2">
          {users.map((user) => (
            <li
              key={user.user_id}
              className="flex items-center gap-4 rounded-xl border border-border/80 bg-card p-4"
            >
              <ProfileAvatar
                name={user.username}
                picture={user.profile_picture}
              />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/profile/${encodeURIComponent(user.username)}`}
                  className="block truncate font-semibold hover:underline"
                >
                  {user.username}
                </Link>
                <span className="text-sm text-muted-foreground">
                  {postedLabel(user.last_posted_at)}
                </span>
              </div>
              <button
                type="button"
                className="text-sm font-semibold text-muted-foreground hover:text-foreground"
                onClick={() => following.unfollow.mutate(user.user_id)}
                disabled={
                  following.unfollow.isPending &&
                  following.unfollow.variables === user.user_id
                }
              >
                Unfollow
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
