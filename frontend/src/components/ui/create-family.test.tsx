import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ apiFetch }));
import { CreateFamily, type CreateFamilyProps } from './create-family';

function setup(overrides: Partial<CreateFamilyProps> = {}) {
  const props: CreateFamilyProps = {
    open: true,
    onOpenChange: vi.fn(),
    onCreateFamily: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  const view = render(<CreateFamily {...props} />);
  return { user: userEvent.setup(), props, ...view };
}

describe('CreateFamily', () => {
  beforeEach(() => vi.clearAllMocks());
  it('submits only a trimmed name and closes after success', async () => {
    const { user, props } = setup();
    await user.type(screen.getByLabelText('Family Name'), '  Graph Grinders  ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(props.onCreateFamily).toHaveBeenCalledWith({
      name: 'Graph Grinders',
    });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls POST /families by default without requesting problem data', async () => {
    apiFetch.mockResolvedValue({ id: 'family', name: 'New family' });
    const { user, props } = setup({ onCreateFamily: undefined });
    expect(screen.queryByText('Weekly Targets')).not.toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Reward|Punishment/),
    ).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Family Name'), ' New family ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(apiFetch).toHaveBeenCalledExactlyOnceWith('/families', {
      method: 'POST',
      body: JSON.stringify({ name: 'New family' }),
    });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('allows editing an initial name', async () => {
    const { user, props } = setup({ initialValues: { name: 'Initial name' } });
    await user.clear(screen.getByLabelText('Family Name'));
    await user.type(screen.getByLabelText('Family Name'), 'Renamed family');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(props.onCreateFamily).toHaveBeenCalledWith({
      name: 'Renamed family',
    });
  });

  it('rejects whitespace-only names without calling the API', async () => {
    const { user, props } = setup();
    await user.type(screen.getByLabelText('Family Name'), '   ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Family name must be 1–100 characters.',
    );
    expect(props.onCreateFamily).not.toHaveBeenCalled();
    expect(props.onOpenChange).not.toHaveBeenCalled();
  });

  it('shows backend errors when using the default create request', async () => {
    apiFetch.mockRejectedValue(new Error('A Bearer access token is required'));
    const { user, props } = setup({
      onCreateFamily: undefined,
      initialValues: { name: 'Family' },
    });
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A Bearer access token is required',
    );
    expect(props.onOpenChange).not.toHaveBeenCalled();
  });

  it('prevents duplicate submissions and dismissal during creation', async () => {
    let finish!: () => void;
    const onCreateFamily = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { user, props } = setup({
      onCreateFamily,
      initialValues: { name: 'Family' },
    });
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(screen.getByLabelText('Family Name')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Creating…' }));
    await user.keyboard('{Escape}');
    expect(props.onOpenChange).not.toHaveBeenCalled();
    expect(onCreateFamily).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('preserves entered data on API failure and allows retrying', async () => {
    const onCreateFamily = vi
      .fn()
      .mockRejectedValueOnce(new Error('You already belong to 5 families.'))
      .mockResolvedValueOnce(undefined);
    const { user, props } = setup({ onCreateFamily });
    await user.type(screen.getByLabelText('Family Name'), 'Keep this name');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already belong to 5 families.',
    );
    expect(screen.getByLabelText('Family Name')).toHaveValue('Keep this name');
    expect(props.onOpenChange).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(onCreateFamily).toHaveBeenCalledTimes(2);
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('cancels without creating and starts fresh when reopened', async () => {
    const { user, props, rerender } = setup();
    await user.type(screen.getByLabelText('Family Name'), 'Discard this');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onCreateFamily).not.toHaveBeenCalled();
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
    rerender(<CreateFamily {...props} open={false} />);
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    rerender(<CreateFamily {...props} />);
    expect(await screen.findByLabelText('Family Name')).toHaveValue('');
  });
});
