'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api/client';
import { ChallengesContent } from '@/components/family/challenges-content';
import { FamilyHeader } from '@/components/family/family-header';
import { useCurrentUserId } from '@/hooks/use-current-user-id';

type Family = {
  id: string;
  name: string;
};

export default function FamilyPage() {
  const { familyId } = useParams<{ familyId: string }>();
  const currentUser = useCurrentUserId();

  const {
    data: family,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['family', familyId],
    queryFn: () => apiFetch<Family>(`/families/${familyId}`),
  });
  const owner = useQuery({
    queryKey: ['family-owner', familyId],
    queryFn: () => apiFetch<{ user_id: string }>(`/families/${familyId}/owner`),
    enabled: Boolean(family),
  });

  if (isLoading) return <p>Loading family...</p>;

  if (isError || !family) {
    return <p>Could not load family.</p>;
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col-reverse gap-6 px-4 pb-10 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
        <ChallengesContent key={familyId} familyId={familyId} />
      </div>
      <aside className="mt-4 w-full lg:sticky lg:top-4 lg:mt-17 lg:w-[269px] lg:shrink-0">
        <FamilyHeader
          key={family.id}
          family={family}
          currentUserId={currentUser.data ?? null}
          ownerId={owner.data?.user_id ?? null}
          onLeft={() => window.location.replace('/')}
        />
        {owner.isError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            Could not check family ownership. Refresh to try again.
          </p>
        )}
      </aside>
    </div>
  );
}
