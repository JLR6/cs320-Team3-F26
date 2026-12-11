import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTags } from '@/lib/posts/posts-api';
import { SearchBar } from './searchBar';

vi.mock('@/lib/posts/posts-api', () => ({ getTags: vi.fn() }));

describe('SearchBar', () => {
  beforeEach(() => vi.mocked(getTags).mockResolvedValue([]));

  // forwards search text and only valid positive problem numbers to the feed
  it('reports text and valid problem number filters', async () => {
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    render(<SearchBar onFiltersChange={onFiltersChange} />);

    await user.type(
      screen.getByPlaceholderText('Search post descriptions...'),
      '  graph  ',
    );
    await user.type(screen.getByLabelText('Problem Number (Optional)'), '42');

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      tags: [],
      difficulties: [],
      timeComplexities: [],
      q: 'graph',
      problemNumber: 42,
    });
  });

  // selects tag difficulty and complexity filters with their backend values
  it('reports each selected filter using the expected value', async () => {
    vi.mocked(getTags).mockResolvedValue(['Graph', 'Array']);
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    render(<SearchBar onFiltersChange={onFiltersChange} />);

    await user.click(await screen.findByRole('button', { name: '#Graph' }));
    await user.click(screen.getByRole('button', { name: 'Easy' }));
    await user.click(screen.getByRole('button', { name: 'O(n)' }));

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      tags: ['Graph'],
      difficulties: ['Easy'],
      timeComplexities: ['O(n)'],
      q: '',
      problemNumber: undefined,
    });
  });

  // filters loaded tags and clears every active filter together
  it('filters tags and clears all selected values', async () => {
    vi.mocked(getTags).mockResolvedValue(['Graph', 'Array']);
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    render(<SearchBar onFiltersChange={onFiltersChange} />);

    await screen.findByRole('button', { name: '#Graph' });
    await user.type(screen.getByLabelText('Search tags'), 'array');
    expect(screen.queryByRole('button', { name: '#Graph' })).toBeNull();
    await user.click(screen.getByRole('button', { name: '#Array' }));
    await user.click(screen.getByRole('button', { name: 'Clear all' }));

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      tags: [],
      difficulties: [],
      timeComplexities: [],
      q: '',
      problemNumber: undefined,
    });
  });

  // expands long tag lists and removes a tag when it is selected again
  it('toggles the full tag list and selected tag state', async () => {
    vi.mocked(getTags).mockResolvedValue([
      'Tag 1',
      'Tag 2',
      'Tag 3',
      'Tag 4',
      'Tag 5',
      'Tag 6',
      'Tag 7',
      'Tag 8',
      'Tag 9',
    ]);
    const user = userEvent.setup();
    const onFiltersChange = vi.fn();
    render(<SearchBar onFiltersChange={onFiltersChange} />);

    await screen.findByRole('button', { name: '#Tag 1' });
    await user.click(screen.getByRole('button', { name: 'Show all tags' }));
    expect(screen.getByRole('button', { name: '#Tag 9' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show fewer tags' }));
    await user.click(screen.getByRole('button', { name: '#Tag 1' }));
    await user.click(screen.getByRole('button', { name: '#Tag 1' }));

    expect(onFiltersChange).toHaveBeenLastCalledWith({
      tags: [],
      difficulties: [],
      timeComplexities: [],
      q: '',
      problemNumber: undefined,
    });
  });
});
