import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/lib/api/client';

const { createChallenge, updateChallenge } = vi.hoisted(() => ({
  createChallenge: vi.fn(),
  updateChallenge: vi.fn(),
}));
// use a fake API response instead of actually creating challenges
vi.mock('@/lib/api/challenges', () => ({ createChallenge, updateChallenge }));

import { CreateChallengeForm } from './create-challenge-form';

describe('CreateChallengeForm', () => {
  const onCreated = vi.fn();
  const onCancel = vi.fn();
  beforeEach(() => vi.clearAllMocks());
  function renderForm() {
    return render(
      <CreateChallengeForm
        familyId="family1"
        onCreated={onCreated}
        onCancel={onCancel}
      />,
    );
  }

  // make sure all the inputs show up
  it('shows the challenge fields', () => {
    renderForm();
    expect(screen.getByLabelText('Easy')).toBeInTheDocument();
    expect(screen.getByLabelText('Medium')).toBeInTheDocument();
    expect(screen.getByLabelText('Hard')).toBeInTheDocument();
    expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Reward')).toBeInTheDocument();
    expect(screen.getByLabelText('Punishment')).toBeInTheDocument();
  });

  // the same problem shouldn't be added twice
  it('rejects duplicate problem numbers', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByPlaceholderText('1, 15, 200'), '1, 1');
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));
    expect(screen.getByRole('alert')).toHaveTextContent('unique');
    expect(createChallenge).not.toHaveBeenCalled();
  });

  // rejects assigned problem numbers outside the allowed positive range
  it('rejects nonpositive assigned problem numbers', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByPlaceholderText('1, 15, 200'), '0');
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'positive problem numbers',
    );
    expect(createChallenge).not.toHaveBeenCalled();
  });

  // rejects schedules longer than the supported seven day window
  it('rejects a challenge date range longer than seven days', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.clear(screen.getByLabelText('Start Date'));
    await user.type(screen.getByLabelText('Start Date'), '2026-12-01');
    await user.clear(screen.getByLabelText('End Date'));
    await user.type(screen.getByLabelText('End Date'), '2026-12-10');
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));

    expect(screen.getByRole('alert')).toHaveTextContent('between 1 and 7 days');
  });

  // explains authorization failures returned by challenge management
  it('explains forbidden challenge creation', async () => {
    const user = userEvent.setup();
    createChallenge.mockRejectedValue(new ApiError(403, 'forbidden'));
    renderForm();
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only family owners and admins',
    );
  });

  // check that submitting the form calls the API
  it('creates a challenge with valid inputs', async () => {
    const user = userEvent.setup();
    const challenge = { id: 'challenge1' };
    createChallenge.mockResolvedValue(challenge);
    renderForm();
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));
    await waitFor(() => {
      expect(createChallenge).toHaveBeenCalledWith(
        'family1',
        expect.objectContaining({
          required_easy: 0,
          required_medium: 0,
          required_hard: 0,
          problem_order: [],
        }),
      );
    });

    expect(onCreated).toHaveBeenCalledWith(challenge);
  });

  // show an error if something goes wrong with the request
  it('shows an error when the request fails', async () => {
    const user = userEvent.setup();
    createChallenge.mockRejectedValue(new Error('Network error'));
    renderForm();
    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));
    expect(
      await screen.findByText(/Could not create the challenge/),
    ).toBeInTheDocument();
  });

  // returns to challenge management when the user cancels the form
  it('lets the user cancel', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  // make sure editing loads the old values and saves them
  it('edits an existing challenge', async () => {
    const challenge = {
      id: 'challenge1',
      family_id: 'family1',
      required_easy: 2,
      required_medium: 1,
      required_hard: 0,
      points_easy: 1,
      points_medium: 2,
      points_hard: 3,
      start_date: '2026-11-12',
      end_date: '2026-11-18',
      problem_order: [],
      reward_description: '',
      punishment_description: '',
      created_by: 'user1',
      created_at: null,
      updated_at: null,
    };

    const user = userEvent.setup();
    updateChallenge.mockResolvedValue(challenge);

    render(
      <CreateChallengeForm
        familyId="family1"
        challenge={challenge}
        onCreated={onCreated}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByLabelText('Easy')).toHaveValue(2);

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(updateChallenge).toHaveBeenCalledWith(
        'family1',
        'challenge1',
        expect.objectContaining({ required_easy: 2 }),
      );
    });

    expect(onCreated).toHaveBeenCalledWith(challenge);
  });
});
