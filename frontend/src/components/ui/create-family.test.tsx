import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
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
  it('submits a trimmed name with API defaults and closes after success', async () => {
    const { user, props } = setup();
    await user.type(screen.getByLabelText('Family Name'), '  Graph Grinders  ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(props.onCreateFamily).toHaveBeenCalledWith({
      name: 'Graph Grinders',
      required_easy: 0,
      required_medium: 0,
      required_hard: 0,
      reward_decription: '',
      punishment_decription: '',
    });
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('sends every supported field using the backend names and numeric counts', async () => {
    const { user, props } = setup({
      initialValues: { name: 'Initial name', required_easy: 3 },
    });
    await user.clear(screen.getByLabelText('Family Name'));
    await user.type(screen.getByLabelText('Family Name'), 'New family');
    await user.clear(screen.getByLabelText('Medium'));
    await user.type(screen.getByLabelText('Medium'), '2');
    await user.clear(screen.getByLabelText('Hard'));
    await user.type(screen.getByLabelText('Hard'), '1');
    await user.type(
      screen.getByLabelText(/Reward/),
      '  Pick the next problems  ',
    );
    await user.type(
      screen.getByLabelText(/Punishment/),
      '  Explain a Hard problem  ',
    );
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(props.onCreateFamily).toHaveBeenCalledWith({
      name: 'New family',
      required_easy: 3,
      required_medium: 2,
      required_hard: 1,
      reward_decription: 'Pick the next problems',
      punishment_decription: 'Explain a Hard problem',
    });
  });

  it('rejects whitespace-only names and enforces the backend count limits', async () => {
    const { user, props } = setup();
    await user.type(screen.getByLabelText('Family Name'), '   ');
    await user.click(screen.getByRole('button', { name: 'Create Family' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Family name must be 1–100 characters.',
    );
    await user.type(screen.getByLabelText('Family Name'), 'Family');
    const easy = screen.getByLabelText('Easy');
    for (const invalid of ['-1', '1001', '1.5', '']) {
      await user.clear(easy);
      if (invalid) await user.type(easy, invalid);
      expect(easy).toBeInvalid();
      await user.click(screen.getByRole('button', { name: 'Create Family' }));
    }
    expect(props.onCreateFamily).not.toHaveBeenCalled();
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
