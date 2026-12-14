'use client';

import { useState, type FormEvent } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createFamily, type Family } from '@/lib/api/families';
import { notifyFamiliesChanged } from '@/lib/family-events';

type CreateFamilyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (family: Family) => void;
};

export function CreateFamilyDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateFamilyDialogProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Family name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const family = await createFamily({ name: trimmed });
      notifyFamiliesChanged();
      setName('');
      onOpenChange(false);
      onCreated?.(family);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to create the family. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-6 shadow-lg outline-none">
          <Dialog.Title className="text-lg font-bold">
            Create Family
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            You will become the family owner and its first member.
          </Dialog.Description>
          <form className="mt-5 space-y-4" onSubmit={submit}>
            <div className="space-y-2">
              <label htmlFor="family-name" className="font-medium">
                Family name
              </label>
              <Input
                id="family-name"
                value={name}
                maxLength={100}
                autoFocus
                disabled={saving}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Dialog.Close
                render={
                  <Button type="button" variant="outline" disabled={saving} />
                }
              >
                Cancel
              </Dialog.Close>
              <Button type="submit" disabled={saving}>
                {saving ? 'Creating...' : 'Create Family'}
              </Button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
