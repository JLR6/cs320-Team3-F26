'use client';

import * as React from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

/** POST /families body. Field names match CreateFamilyDto, including its spelling. */
export interface CreateFamilyData {
  name: string;
  required_easy: number;
  required_medium: number;
  required_hard: number;
  reward_decription: string;
  punishment_decription: string;
}

export interface CreateFamilyProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Resolve after creation succeeds; reject with an Error to display a failure. */
  onCreateFamily: (body: CreateFamilyData) => Promise<unknown>;
  /** Optional starting values, read each time the dialog opens. */
  initialValues?: Partial<CreateFamilyData>;
}

const targets = [
  { field: 'required_easy', label: 'Easy' },
  { field: 'required_medium', label: 'Medium' },
  { field: 'required_hard', label: 'Hard' },
] as const;

/** Matches EditFamily. The caller handles authentication and POST /families. */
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
  onCreateFamily,
  onOpenChange,
  pendingRef,
  nameInputRef,
}: CreateFamilyProps & {
  pendingRef: React.RefObject<boolean>;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const id = React.useId();
  const [name, setName] = React.useState(initialValues?.name ?? '');
  const [counts, setCounts] = React.useState({
    required_easy: String(initialValues?.required_easy ?? 0),
    required_medium: String(initialValues?.required_medium ?? 0),
    required_hard: String(initialValues?.required_hard ?? 0),
  });
  const [reward, setReward] = React.useState(
    initialValues?.reward_decription ?? '',
  );
  const [punishment, setPunishment] = React.useState(
    initialValues?.punishment_decription ?? '',
  );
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
    if (
      Object.values(counts).some(
        (value) =>
          value.trim() === '' ||
          !Number.isInteger(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 1000,
      )
    ) {
      setError('Weekly targets must be whole numbers from 0 to 1000.');
      return;
    }
    if (reward.length > 500 || punishment.length > 500) {
      setError(
        'Reward and punishment descriptions must be at most 500 characters.',
      );
      return;
    }

    pendingRef.current = true;
    setBusy(true);
    setError('');
    try {
      await onCreateFamily({
        name: trimmedName,
        required_easy: Number(counts.required_easy),
        required_medium: Number(counts.required_medium),
        required_hard: Number(counts.required_hard),
        reward_decription: reward.trim(),
        punishment_decription: punishment.trim(),
      });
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
          Create a family and set weekly goals. You’ll be the family owner.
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
          <fieldset className="min-w-0">
            <legend className="font-semibold">Weekly Targets</legend>
            <p
              id={`${id}-targets-help`}
              className="mt-1 mb-2 text-sm text-muted-foreground"
            >
              Problems each member should solve per week.
            </p>
            <div className="grid grid-cols-3 gap-3">
              {targets.map(({ field, label }) => (
                <div key={field}>
                  <label
                    htmlFor={`${id}-${field}`}
                    className="text-sm font-semibold"
                  >
                    {label}
                  </label>
                  <Input
                    id={`${id}-${field}`}
                    name={field}
                    type="number"
                    min={0}
                    max={1000}
                    step={1}
                    required
                    value={counts[field]}
                    onChange={(event) =>
                      setCounts((current) => ({
                        ...current,
                        [field]: event.target.value,
                      }))
                    }
                    aria-describedby={`${id}-targets-help`}
                    className="mt-1 h-10 border-border text-base md:text-base"
                  />
                </div>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor={`${id}-reward`} className="font-semibold">
              Reward{' '}
              <span className="text-sm font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Textarea
              id={`${id}-reward`}
              name="reward_decription"
              value={reward}
              onChange={(event) => setReward(event.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Describe the reward for meeting the goals"
              className="mt-1 resize-y rounded-sm border-border text-base md:text-base"
            />
          </div>
          <div>
            <label htmlFor={`${id}-punishment`} className="font-semibold">
              Punishment{' '}
              <span className="text-sm font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <Textarea
              id={`${id}-punishment`}
              name="punishment_decription"
              value={punishment}
              onChange={(event) => setPunishment(event.target.value)}
              maxLength={500}
              rows={2}
              placeholder="Describe what happens if goals are missed"
              className="mt-1 resize-y rounded-sm border-border text-base md:text-base"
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
