'use client';

import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type Props = {
  family: { id: string; name: string };
  currentUserId: string | null;
  ownerId: string | null;
  onLeft: () => void;
};

export function FamilyHeader({
  family,
  currentUserId,
  ownerId,
  onLeft,
}: Props) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const isOwner = currentUserId !== null && currentUserId === ownerId;

  async function leaveFamily() {
    if (!currentUserId || !ownerId || isOwner || leaving) return;
    setLeaving(true);
    setError('');
    try {
      await apiFetch<void>(`/user-families/${family.id}`, { method: 'DELETE' });
      setOpen(false);
      onLeft();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not leave the family.',
      );
    } finally {
      setLeaving(false);
    }
  }

  return (
    <>
      <section
        aria-label="Family"
        className="rounded-xl bg-card p-6 shadow-[0_0_8px_rgba(0,0,0,0.1)]"
      >
        
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary text-lg font-bold text-secondary-foreground"
          >
            {family.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold" title={family.name}>
              {family.name}
            </h1>
            <p className="text-xs text-muted-foreground">Family</p>
          </div>
        </div>

        <Button
          variant="ghost"
          className="mt-5 h-9 w-full rounded-sm bg-secondary text-sm font-bold hover:bg-secondary/80"
          disabled={!currentUserId || !ownerId}
          onClick={() => {
            setError('');
            setOpen(true);
          }}
        >
          <LogOut aria-hidden="true" /> Leave Family
        </Button>
      </section>

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave {family.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {isOwner
                ? 'Transfer ownership to another member before leaving this family.'
                : 'You will lose access to this family and its challenges.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              variant="outline"
              disabled={leaving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            {!isOwner && (
              <Button
                variant="destructive"
                disabled={leaving}
                onClick={() => void leaveFamily()}
              >
                {leaving ? 'Leaving...' : 'Leave Family'}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
