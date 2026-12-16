'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  CreateFamily,
  type CreateFamilyData,
} from '@/components/ui/create-family';

export default function CreateFamilyDemo() {
  const [open, setOpen] = useState(true);
  const [created, setCreated] = useState<CreateFamilyData | null>(null);

  return (
    <main className="mx-auto w-full max-w-3xl p-4 sm:p-6">
      <h1 className="mb-2 text-2xl font-bold">Create Family Preview</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Demo only. No family will be saved to the database.
      </p>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Create Family
      </Button>
      {created && (
        <p role="status" className="mt-4">
          Created “{created.name}” in the preview.
        </p>
      )}
      <CreateFamily
        open={open}
        onOpenChange={setOpen}
        onCreateFamily={async (body) => {
          setCreated(body);
        }}
      />
    </main>
  );
}
