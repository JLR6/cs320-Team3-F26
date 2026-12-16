'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getFamilies, type Family } from '@/lib/api/families';
import { CreateFamilyDialog } from './create-family-dialog';

/** A small authenticated entry point to families from the main feed. */
export function FamilyFeedPanel({ signedIn }: { signedIn: boolean }) {
  const [families, setFamilies] = useState<Family[]>([]);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const load = () => {
      getFamilies()
        .then((data) => {
          if (!active) return;
          setFamilies(data);
          setError(false);
        })
        .catch(() => active && setError(true));
    };
    load();
    window.addEventListener('families:changed', load);
    return () => {
      active = false;
      window.removeEventListener('families:changed', load);
    };
  }, [signedIn]);

  if (!signedIn) return null;

  return (
    <section
      className="rounded-xl border bg-card p-4"
      aria-label="Your families"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Your Families</h2>
        <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
          <Plus className="size-4" /> Create
        </Button>
      </div>
      {error ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Could not load families.
        </p>
      ) : families.length ? (
        <ul className="mt-3 space-y-1">
          {families.map((family) => (
            <li key={family.id}>
              <Link
                className="block truncate rounded px-2 py-1 text-sm hover:bg-muted hover:underline"
                href={`/family/${family.id}`}
              >
                {family.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Create a family to work toward goals together.
        </p>
      )}
      <CreateFamilyDialog open={open} onOpenChange={setOpen} />
    </section>
  );
}
