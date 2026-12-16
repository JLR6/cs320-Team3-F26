import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFamilies } from '@/lib/api/families';
import { FamilyFeedPanel } from './family-feed-panel';

vi.mock('@/lib/api/families', () => ({ getFamilies: vi.fn() }));
vi.mock('./create-family-dialog', () => ({
  CreateFamilyDialog: ({ open }: { open: boolean }) =>
    open ? <p>family dialog</p> : null,
}));

describe('FamilyFeedPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  // leaves no family controls behind for signed out visitors
  it('renders nothing when signed out', () => {
    const { container } = render(<FamilyFeedPanel signedIn={false} />);

    expect(container).toBeEmptyDOMElement();
    expect(getFamilies).not.toHaveBeenCalled();
  });

  // displays each family with a route to its overview
  it('loads and links the current users families', async () => {
    vi.mocked(getFamilies).mockResolvedValue([
      {
        id: 'family-1',
        name: 'Graph Grinders',
        created_at: null,
        updated_at: null,
      },
    ]);
    render(<FamilyFeedPanel signedIn />);

    expect(
      await screen.findByRole('link', { name: 'Graph Grinders' }),
    ).toHaveAttribute('href', '/family/family-1');
  });

  // opens the creation dialog and preserves the error state on a failed load
  it('opens creation and reports loading failures', async () => {
    vi.mocked(getFamilies).mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    render(<FamilyFeedPanel signedIn />);

    await user.click(screen.getByRole('button', { name: /create/i }));
    expect(screen.getByText('family dialog')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText('Could not load families.')).toBeInTheDocument(),
    );
  });
});
