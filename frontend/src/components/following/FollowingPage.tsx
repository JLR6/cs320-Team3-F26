'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, UsersRound } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';

export type FollowedUser = {
  id: string;
  username?: string | null;
  email?: string | null;
  followedAt: string;
};

// Temporary UI data until the API exposes a paginated following endpoint.
const demoUsers: FollowedUser[] = [
  { id: 'maya-chen', email: 'maya.chen@example.com', username: 'mayacodes', followedAt: '2026-12-02' },
  { id: 'leo-martin', email: 'leo.martin@example.com', username: 'leomartin', followedAt: '2026-11-29' },
  { id: 'amira-hassan', email: 'amira.hassan@example.com', username: 'amira_h', followedAt: '2026-11-24' },
  { id: 'noah-williams', email: 'noah.williams@example.com', username: 'noahbuilds', followedAt: '2026-11-20' },
  { id: 'sofia-rossi', email: 'sofia.rossi@example.com', username: 'sofia.codes', followedAt: '2026-11-16' },
  { id: 'ethan-brooks', email: 'ethan.brooks@example.com', username: 'ebrooks', followedAt: '2026-11-13' },
  { id: 'priya-shah', email: 'priya.shah@example.com', username: 'priyashah', followedAt: '2026-11-09' },
  { id: 'lucas-kim', email: 'lucas.kim@example.com', username: 'lucaskim', followedAt: '2026-11-05' },
  { id: 'zoe-patel', email: 'zoe.patel@example.com', username: 'zoepatel', followedAt: '2026-11-01' },
  { id: 'owen-reed', email: 'owen.reed@example.com', username: 'owenreed', followedAt: '2026-10-27' },
  { id: 'nina-flores', email: 'nina.flores@example.com', username: 'ninaflores', followedAt: '2026-10-22' },
  { id: 'sam-taylor', email: 'sam.taylor@example.com', followedAt: '2026-10-18' },
];

export function FollowingUserCard({ user }: { user: FollowedUser }) {
  const name = user.username?.trim() || 'Member';
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <Link
      href={`/profile/${encodeURIComponent(user.id)}`}
      aria-label={`View ${name}'s profile`}
      className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="flex flex-row items-center gap-4 rounded-xl border-border/80 bg-card p-4 shadow-sm transition-colors group-hover:bg-accent/50 sm:p-5">
        <Avatar className="size-12 shrink-0">
          <AvatarFallback className="bg-primary/15 font-semibold text-primary">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-card-foreground">
            {user.email || 'Email unavailable'}
          </span>
          {user.username && (
            <span className="mt-0.5 block truncate text-sm text-muted-foreground">
              @{user.username}
            </span>
          )}
        </span>
        <span className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          View profile
        </span>
      </Card>
    </Link>
  );
}

export default function FollowingPage() {
  const [sort, setSort] = useState<'latest' | 'alphabetical'>('latest');
  const [visibleCount, setVisibleCount] = useState(10);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const sortedUsers = useMemo(() => {
    const users = [...demoUsers];
    return users.sort((a, b) =>
      sort === 'latest'
        ? b.followedAt.localeCompare(a.followedAt)
        : (a.username || 'Member').localeCompare(b.username || 'Member'),
    );
  }, [sort]);
  const visibleUsers = sortedUsers.slice(0, visibleCount);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || visibleCount >= sortedUsers.length) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisibleCount((count) => count + 10);
      },
      { rootMargin: '160px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visibleCount, sortedUsers.length]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-7 flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
            <UsersRound aria-hidden="true" className="size-4" /> Your following list
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Following
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {demoUsers.length} people you follow
          </p>
        </div>
        <label className="relative flex w-full items-center sm:w-auto">
          <span className="sr-only">Sort following list</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
            className="h-10 w-full appearance-none rounded-lg border border-input bg-background py-2 pl-3 pr-9 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-48"
          >
            <option value="latest">Recently followed</option>
            <option value="alphabetical">Alphabetical</option>
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
        </label>
      </header>

      <section aria-label="People you follow" className="space-y-3">
        {visibleUsers.map((user) => (
          <FollowingUserCard key={user.id} user={user} />
        ))}
      </section>
      {visibleCount < sortedUsers.length && (
        <div ref={sentinelRef} className="py-8 text-center text-sm text-muted-foreground" aria-live="polite">
          Loading more people…
        </div>
      )}
    </main>
  );
}
