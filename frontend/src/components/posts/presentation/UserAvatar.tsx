import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

// Grey circle with initials (swap in the profile picture later)
export function UserAvatar({
  name,
  avatarUrl,
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);
  return (
    <Avatar className={className}>
      {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
      <AvatarFallback className="bg-muted text-xs">{initials}</AvatarFallback>
    </Avatar>
  );
}
