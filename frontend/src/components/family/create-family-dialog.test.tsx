import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFamily } from '@/lib/api/families';
import { notifyFamiliesChanged } from '@/lib/family-events';
import { CreateFamilyDialog } from './create-family-dialog';

vi.mock('@/lib/api/families', () => ({ createFamily: vi.fn() }));
vi.mock('@/lib/family-events', () => ({ notifyFamiliesChanged: vi.fn() }));

describe('CreateFamilyDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  // prevents empty family names from reaching the api
  it('requires a family name', async () => {
    const user = userEvent.setup();
    render(<CreateFamilyDialog open onOpenChange={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Create Family' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Family name is required',
    );
    expect(createFamily).not.toHaveBeenCalled();
  });

  // trims the name and informs family interfaces after a successful creation
  it('creates a family and closes the dialog', async () => {
    vi.mocked(createFamily).mockResolvedValue({
      id: 'family-1',
      name: 'Graph Grinders',
      created_at: null,
      updated_at: null,
    });
    const onOpenChange = vi.fn();
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(
      <CreateFamilyDialog
        open
        onOpenChange={onOpenChange}
        onCreated={onCreated}
      />,
    );

    await user.type(screen.getByLabelText('Family name'), '  Graph Grinders  ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));

    await waitFor(() =>
      expect(createFamily).toHaveBeenCalledWith({ name: 'Graph Grinders' }),
    );
    expect(notifyFamiliesChanged).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'family-1' }),
    );
  });

  // keeps the dialog open and displays the failure returned by the api
  it('shows a creation error', async () => {
    vi.mocked(createFamily).mockRejectedValue(new Error('Name already exists'));
    const user = userEvent.setup();
    render(<CreateFamilyDialog open onOpenChange={vi.fn()} />);

    await user.type(screen.getByLabelText('Family name'), 'Graph Grinders');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Name already exists',
    );
  });
});
