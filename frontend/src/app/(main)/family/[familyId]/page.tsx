'use client';

import { useParams } from 'next/navigation';
import { FamilyContent } from '@/components/family/family-content';

export default function FamilyPage() {
  const { familyId } = useParams<{ familyId: string }>();
  return <FamilyContent key={familyId} familyId={familyId} />;
}
