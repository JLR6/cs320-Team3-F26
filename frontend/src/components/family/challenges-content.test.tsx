import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const {
  getChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
  getUser,
  apiFetch,
} = vi.hoisted(() => ({
  getChallenges: vi.fn(),
  createChallenge: vi.fn(),
  updateChallenge: vi.fn(),
  deleteChallenge: vi.fn(),
  getUser: vi.fn(),
  apiFetch: vi.fn(),
}));

vi.mock('@/lib/api/challenges', () => ({
  getChallenges,
  createChallenge,
  updateChallenge,
  deleteChallenge,
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser },
  }),
}));

vi.mock('@/lib/api/client', () => ({ apiFetch }));

import { ChallengesContent } from './challenges-content';

const challenge = {
  id: 'challenge1',
  family_id: 'family1',
  required_easy: 2,
  required_medium: 1,
  required_hard: 0,
  points_easy: 1,
  points_medium: 2,
  points_hard: 3,
  start_date: '2026-12-03',
  end_date: '2026-12-09',
  problem_order: [1, 15],
  reward_description: 'Gain a point',
  punishment_description: 'Lose a point',
  created_by: 'user1',
  created_at: null,
  updated_at: null,
};

describe('ChallengesContent', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    getChallenges.mockResolvedValue([challenge]);

    getUser.mockResolvedValue({
      data: { user: { id: 'user1' } },
    });

    apiFetch.mockImplementation((path: string) => {
      if (path.endsWith('/owner')) {
        return Promise.resolve({ user_id: 'user1' });
      }
      return Promise.resolve([]);
    });
  });

  function renderChallenges() {
    return render(<ChallengesContent familyId="family1" />);
  }

  it('displays the challenges', async () => {
    renderChallenges();

    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();
    expect(screen.getByText('Medium: 1')).toBeInTheDocument();
    expect(screen.getByText('Hard: 0')).toBeInTheDocument();
    expect(screen.getByText('Points per Solved Problem')).toBeInTheDocument();
    expect(screen.getByText('Easy: 1, Medium: 2, Hard: 3')).toBeInTheDocument();
    expect(screen.getByText('#1, #15')).toBeInTheDocument();
    expect(getChallenges).toHaveBeenCalledWith('family1');
  });

  it('shows a message when there are no challenges', async () => {
    getChallenges.mockResolvedValue([]);
    renderChallenges();

    expect(await screen.findByText('No challenges yet.')).toBeInTheDocument();
  });

  it('shows optional fields as empty when a challenge has none', async () => {
    getChallenges.mockResolvedValue([
      {
        ...challenge,
        problem_order: [],
        reward_description: '',
        punishment_description: '',
      },
    ]);
    renderChallenges();
    expect(
      await screen.findByText('No specific problems assigned.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('None')).toHaveLength(2);
  });

  it('shows an error when challenges fail to load', async () => {
    getChallenges.mockRejectedValue(new Error('Network error'));
    renderChallenges();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load challenges.',
    );
  });

  it('allows the owner to manage challenges', async () => {
    renderChallenges();

    expect(
      await screen.findByRole('button', { name: '+ Create Challenge' }),
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('allows admins to manage challenges', async () => {
    apiFetch.mockImplementation((path: string) => {
      if (path.endsWith('/owner')) {
        return Promise.resolve({ user_id: 'user2' });
      }
      return Promise.resolve([{ user_id: 'user1' }]);
    });

    renderChallenges();

    expect(
      await screen.findByRole('button', { name: '+ Create Challenge' }),
    ).toBeInTheDocument();
  });

  it('does not let regular members manage challenges', async () => {
    apiFetch.mockImplementation((path: string) => {
      if (path.endsWith('/owner')) {
        return Promise.resolve({ user_id: 'user2' });
      }
      return Promise.resolve([]);
    });

    renderChallenges();

    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: '+ Create Challenge' }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
  });

  it('does not allow management while logged out or when the role check fails', async () => {
    getUser.mockResolvedValueOnce({ data: { user: null } });
    const { rerender } = renderChallenges();
    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '+ Create Challenge' }),
    ).not.toBeInTheDocument();
    getUser.mockRejectedValueOnce(new Error('Auth unavailable'));
    rerender(<ChallengesContent familyId="family2" />);
    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: '+ Create Challenge' }),
    ).not.toBeInTheDocument();
  });

  it('keeps challenges visible when the role endpoint fails', async () => {
    apiFetch.mockRejectedValue(new Error('Role unavailable'));
    renderChallenges();
    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument();
  });

  it('ignores a previous family response after switching families', async () => {
    let finishFirst!: (items: (typeof challenge)[]) => void;
    getChallenges.mockImplementation((familyId: string) =>
      familyId === 'family1'
        ? new Promise((resolve) => {
            finishFirst = resolve;
          })
        : Promise.resolve([
            { ...challenge, id: 'new-family', required_easy: 9 },
          ]),
    );
    const { rerender } = renderChallenges();
    rerender(<ChallengesContent familyId="family2" />);
    expect(await screen.findByText('Easy: 9')).toBeInTheDocument();
    await act(async () => finishFirst([challenge]));
    expect(screen.queryByText('Easy: 2')).not.toBeInTheDocument();
  });

  it('closes the create and edit forms when cancelled', async () => {
    const user = userEvent.setup();
    renderChallenges();
    await user.click(
      await screen.findByRole('button', { name: '+ Create Challenge' }),
    );
    expect(
      screen.getByRole('button', { name: 'Create Challenge' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(
      screen.getByRole('button', { name: 'Save Changes' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(
      screen.queryByRole('button', { name: 'Save Changes' }),
    ).not.toBeInTheDocument();
  });

  it('adds a challenge after creating it', async () => {
    const user = userEvent.setup();

    getChallenges.mockResolvedValue([]);
    createChallenge.mockResolvedValue(challenge);

    renderChallenges();

    await user.click(
      await screen.findByRole('button', { name: '+ Create Challenge' }),
    );

    await user.click(screen.getByRole('button', { name: 'Create Challenge' }));

    expect(await screen.findByText('Easy: 2')).toBeInTheDocument();
    expect(createChallenge).toHaveBeenCalled();
  });

  it('updates the displayed challenge after editing', async () => {
    const user = userEvent.setup();

    updateChallenge.mockResolvedValue({
      ...challenge,
      required_easy: 5,
      points_easy: 9,
    });

    renderChallenges();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));

    await user.clear(screen.getByLabelText('Easy'));
    await user.type(screen.getByLabelText('Easy'), '5');
    await user.clear(screen.getByLabelText('Easy points'));
    await user.type(screen.getByLabelText('Easy points'), '9');

    await user.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Easy: 5')).toBeInTheDocument();
    expect(screen.getByText('Easy: 9, Medium: 2, Hard: 3')).toBeInTheDocument();
  });

  it('updates only the selected challenge when several exist', async () => {
    getChallenges.mockResolvedValue([
      challenge,
      { ...challenge, id: 'challenge2', required_easy: 8 },
    ]);
    updateChallenge.mockResolvedValue({ ...challenge, required_easy: 5 });
    renderChallenges();
    const user = userEvent.setup();
    await user.click(
      (await screen.findAllByRole('button', { name: 'Edit' }))[0],
    );
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('Easy: 5')).toBeInTheDocument();
    expect(screen.getByText('Easy: 8')).toBeInTheDocument();
  });

  it('removes a challenge after deleting it', async () => {
    const user = userEvent.setup();

    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
    deleteChallenge.mockResolvedValue(undefined);

    renderChallenges();

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('No challenges yet.')).toBeInTheDocument();

    expect(deleteChallenge).toHaveBeenCalledWith('family1', 'challenge1');
  });

  it('does not delete a challenge when confirmation is cancelled', async () => {
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(false));
    renderChallenges();
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Delete' }));
    expect(deleteChallenge).not.toHaveBeenCalled();
    expect(screen.getByText('Easy: 2')).toBeInTheDocument();
  });

  it('disables other deletes while one is pending', async () => {
    getChallenges.mockResolvedValue([
      challenge,
      { ...challenge, id: 'challenge2' },
    ]);
    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
    let finishDelete!: () => void;
    deleteChallenge.mockReturnValue(
      new Promise<void>((resolve) => {
        finishDelete = resolve;
      }),
    );
    renderChallenges();
    await userEvent
      .setup()
      .click((await screen.findAllByRole('button', { name: 'Delete' }))[0]);
    expect(screen.getByRole('button', { name: 'Deleting...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    expect(deleteChallenge).toHaveBeenCalledOnce();
    finishDelete();
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Deleting...' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('shows an error if deleting fails', async () => {
    const user = userEvent.setup();

    vi.stubGlobal('confirm', vi.fn().mockReturnValue(true));
    deleteChallenge.mockRejectedValue(new Error('Network error'));

    renderChallenges();

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not delete the challenge.',
    );
  });
});
