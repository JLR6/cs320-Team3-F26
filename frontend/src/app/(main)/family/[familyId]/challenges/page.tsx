'use client';

import { useParams } from 'next/navigation';
import { ChallengesContent } from '@/components/family/challenges-content';

export default function FamilyChallengesPage() {
  const { familyId } = useParams<{ familyId: string }>();

  return <ChallengesContent key={familyId} familyId={familyId} />;
}
