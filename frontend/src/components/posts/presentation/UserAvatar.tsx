'use client';

import Link from 'next/link';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useProfilePicture } from '@/hooks/use-profile-picture';

export function UserAvatar({
  name,
  userId,
  className,
}: {
  name: string;
  userId?: string;
  className?: string;
}) {
  const profilePicture = useProfilePicture(userId);
  console.log('PFP render', {
    userId,
    status: profilePicture.status,
    fetchStatus: profilePicture.fetchStatus,
    url: profilePicture.data,
    error: profilePicture.error,
  });
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
  const avatar = (
    <Avatar className={className}>
      {profilePicture.data ? (
        <img
          src={profilePicture.data}
          alt={name}
          className="size-full rounded-full object-cover"
        />
      ) : (
        <AvatarFallback className="bg-muted text-xs">{initials}</AvatarFallback>
      )}
    </Avatar>
  );

  if (!userId) return avatar;

  return (
    <Link
      href={`/profile/${encodeURIComponent(name)}`}
      aria-label={`View ${name}'s profile`}
      className="relative z-10 inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {avatar}
    </Link>
  );
}
