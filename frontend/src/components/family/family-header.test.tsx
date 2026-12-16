import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch }));

import { FamilyHeader } from './family-header';

const family = { id: 'family-1', name: 'Graph Grinders' };

describe('FamilyHeader', () => {
  beforeEach(() => vi.resetAllMocks());

  it('confirms before a member leaves and calls the existing leave route', async () => {
    const user = userEvent.setup();
    const onLeft = vi.fn();
    apiFetch.mockResolvedValue(undefined);
    render(
      <FamilyHeader
        family={family}
        currentUserId="member-1"
        ownerId="owner-1"
        onLeft={onLeft}
      />,
    );

    expect(
      screen.getByRole('heading', { name: family.name }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    expect(apiFetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith('/user-families/family-1', {
        method: 'DELETE',
      });
      expect(onLeft).toHaveBeenCalledOnce();
    });
  });

  it('explains why the owner must transfer ownership first', async () => {
    const user = userEvent.setup();
    render(
      <FamilyHeader
        family={family}
        currentUserId="owner-1"
        ownerId="owner-1"
        onLeft={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    expect(screen.getByText(/Transfer ownership/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('alertdialog')).queryByRole('button', {
        name: 'Leave Family',
      }),
    ).not.toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('keeps the dialog open when leaving fails', async () => {
    const user = userEvent.setup();
    apiFetch.mockRejectedValue(new Error('Unable to leave family'));
    render(
      <FamilyHeader
        family={family}
        currentUserId="member-1"
        ownerId="owner-1"
        onLeft={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Leave Family',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to leave family',
    );
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('does not offer leaving until the owner is known', () => {
    render(
      <FamilyHeader
        family={family}
        currentUserId="member-1"
        ownerId={null}
        onLeft={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Leave Family' })).toBeDisabled();
  });

  it('cancels without leaving and can reopen the confirmation', async () => {
    const user = userEvent.setup();
    render(
      <FamilyHeader
        family={family}
        currentUserId="member-1"
        ownerId="owner-1"
        onLeft={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('clears a previous error before retrying', async () => {
    const user = userEvent.setup();
    const onLeft = vi.fn();
    apiFetch
      .mockRejectedValueOnce('Temporary failure')
      .mockResolvedValueOnce(undefined);
    render(
      <FamilyHeader
        family={family}
        currentUserId="member-1"
        ownerId="owner-1"
        onLeft={onLeft}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Leave Family' }));
    const confirm = within(screen.getByRole('alertdialog')).getByRole(
      'button',
      { name: 'Leave Family' },
    );
    await user.click(confirm);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not leave the family.',
    );
    await user.click(confirm);
    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
    expect(apiFetch).toHaveBeenCalledTimes(2);
  });
});
