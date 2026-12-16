'use client';

import * as React from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createFamily, type FamilyInput } from '@/lib/api/families';

/** POST /families accepts only a name. Weekly goals are set on challenges. */
export type CreateFamilyData = FamilyInput;

export interface CreateFamilyProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Defaults to POST /families. Override to refresh queries or handle the result. */
  onCreateFamily?: (body: CreateFamilyData) => Promise<unknown>;
  /** Optional starting values, read each time the dialog opens. */
  initialValues?: Partial<CreateFamilyData>;
}

/** Matches EditFamily and uses the shared authenticated API client by default. */
export function CreateFamily(props: CreateFamilyProps) {
  const pendingRef = React.useRef(false);
  const nameInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <Dialog.Root
      open={props.open}
      onOpenChange={(open) => {
        if (!pendingRef.current) props.onOpenChange(open);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/10 backdrop-blur-[1px]" />
        <Dialog.Popup
          initialFocus={nameInputRef}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[32rem] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl bg-background text-foreground shadow-lg outline-none"
        >
          <CreateFamilyForm
            {...props}
            pendingRef={pendingRef}
            nameInputRef={nameInputRef}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CreateFamilyForm({
  initialValues,
  onCreateFamily = createFamily,
  onOpenChange,
  pendingRef,
  nameInputRef,
}: CreateFamilyProps & {
  pendingRef: React.RefObject<boolean>;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const id = React.useId();
  const [name, setName] = React.useState(initialValues?.name ?? '');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingRef.current) return;
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 100) {
      setError('Family name must be 1–100 characters.');
      return;
    }
    pendingRef.current = true;
    setBusy(true);
    setError('');
    try {
      await onCreateFamily({ name: trimmedName });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to create family. Please try again.',
      );
      return;
    } finally {
      pendingRef.current = false;
      setBusy(false);
    }
    onOpenChange(false);
  }

  return (
    <>
      <div className="flex shrink-0 items-center justify-between px-6 py-4">
        <Dialog.Title className="text-lg font-bold">Create Family</Dialog.Title>
        <Dialog.Close
          render={<Button variant="ghost" size="icon-sm" />}
          disabled={busy}
          aria-label="Close create family"
        >
          <X className="size-4 text-muted-foreground" />
        </Dialog.Close>
      </div>
      <form
        onSubmit={submit}
        aria-busy={busy}
        className="overflow-y-auto px-6 pb-6 text-base leading-normal"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-4 size-36 rounded-md border border-black/[0.025] bg-[#f5f5f5] dark:bg-secondary"
        />
        <Dialog.Description className="mb-4 text-sm text-muted-foreground">
          Create a family. You’ll be the family owner.
        </Dialog.Description>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <div>
            <label htmlFor={`${id}-name`} className="font-semibold">
              Family Name
            </label>
            <Input
              id={`${id}-name`}
              ref={nameInputRef}
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              maxLength={100}
              placeholder="Enter a family name"
              className="mt-1 h-10 border-border text-base md:text-base"
            />
          </div>
        </fieldset>
        {error && (
          <p
            role="alert"
            className="mt-4 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Dialog.Close
            render={<Button variant="outline" />}
            disabled={busy}
            className="min-h-9 rounded-md px-4"
          >
            Cancel
          </Dialog.Close>
          <Button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-md bg-[#2FB55D] px-4 font-semibold text-black hover:bg-[#2FB55D]/80 disabled:opacity-50"
          >
            {busy ? 'Creating…' : 'Create Family'}
          </Button>
        </div>
      </form>
    </>
  );
}
