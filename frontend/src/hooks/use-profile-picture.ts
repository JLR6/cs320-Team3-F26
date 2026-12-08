'use client';

import { useQuery } from '@tanstack/react-query';
import { getProfilePictureUrl } from '@/lib/api/users';

export const profilePictureKeys = {
  all: ['profile-picture'] as const,
  byUser: (userId?: string) => ['profile-picture', userId] as const,
};

// Profile pictures are signed URLs, so load them through React Query instead
// of treating the storage path included in a post response as an image URL.
export function useProfilePicture(userId?: string) {
  return useQuery({
    queryKey: profilePictureKeys.byUser(userId),
    queryFn: () => getProfilePictureUrl(userId!),
    enabled: Boolean(userId),
    staleTime: 5 * 60 * 1000,
  });
}
