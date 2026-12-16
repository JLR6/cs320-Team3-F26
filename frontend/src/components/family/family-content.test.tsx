import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  addFamilyAdmin,
  deleteFamily,
  getFamily,
  getFamilyAdmins,
  getFamilyMembers,
  getFamilyOwner,
  apiFetch,
  removeFamilyAdmin,
  removeFamilyMember,
  transferFamilyOwnership,
  updateFamily,
  getChallenges,
  getChallengeStandings,
  routerReplace,
  notifyFamiliesChanged,
  useUser,
  familyChat,
} = vi.hoisted(() => ({
  addFamilyAdmin: vi.fn(),
  deleteFamily: vi.fn(),
  getFamily: vi.fn(),
  getFamilyAdmins: vi.fn(),
  getFamilyMembers: vi.fn(),
  getFamilyOwner: vi.fn(),
  apiFetch: vi.fn(),
  removeFamilyAdmin: vi.fn(),
  removeFamilyMember: vi.fn(),
  transferFamilyOwnership: vi.fn(),
  updateFamily: vi.fn(),
  getChallenges: vi.fn(),
  getChallengeStandings: vi.fn(),
  routerReplace: vi.fn(),
  notifyFamiliesChanged: vi.fn(),
  useUser: vi.fn(),
  familyChat: { props: null as FamilyChatProps | null },
}));

vi.mock('@/lib/api/families', () => ({
  addFamilyAdmin,
  deleteFamily,
  getFamily,
  getFamilyAdmins,
  getFamilyMembers,
  getFamilyOwner,
  removeFamilyAdmin,
  removeFamilyMember,
  transferFamilyOwnership,
  updateFamily,
}));
vi.mock('@/lib/api/client', () => ({ apiFetch }));
vi.mock('@/lib/api/challenges', () => ({
  getChallenges,
  getChallengeStandings,
}));
vi.mock('@/lib/family-events', () => ({ notifyFamiliesChanged }));
vi.mock('@/hooks/use-user', () => ({ useUser }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: routerReplace }),
}));
vi.mock('@/components/ui/leaderboard', () => ({
  Leaderboard: ({
    data,
  }: {
    data: { members: { username: string; points: number }[] };
  }) => (
    <p>
      {data.members
        .map((member) => `${member.username}:${member.points}`)
        .join(', ')}
    </p>
  ),
}));
vi.mock('@/components/ui/family-chat', () => ({
  FamilyChat: (props: FamilyChatProps) => {
    familyChat.props = props;
    return <p>family chat</p>;
  },
}));
vi.mock('@/components/ui/edit-family', () => ({
  EditFamily: ({
    open,
    onOpenChange,
    onUpdateFamily,
    onPromoteAdmin,
    onDemoteAdmin,
    onRemoveMember,
    onTransferOwnership,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onUpdateFamily?: (
      familyId: string,
      patch: { name: string },
    ) => Promise<void>;
    onPromoteAdmin?: (
      familyId: string,
      body: { user_id: string },
    ) => Promise<void>;
    onDemoteAdmin?: (familyId: string, userId: string) => Promise<void>;
    onRemoveMember?: (familyId: string, userId: string) => Promise<void>;
    onTransferOwnership?: (familyId: string, userId: string) => Promise<void>;
  }) =>
    open ? (
      <section aria-label="family editor">
        <button onClick={() => onOpenChange(false)}>close editor</button>
        <button
          onClick={() => void onUpdateFamily?.('family-1', { name: 'Renamed' })}
        >
          rename family
        </button>
        <button
          onClick={() =>
            void onPromoteAdmin?.('family-1', { user_id: 'member-1' })
          }
        >
          promote member
        </button>
        <button onClick={() => void onDemoteAdmin?.('family-1', 'member-1')}>
          demote member
        </button>
        <button onClick={() => void onRemoveMember?.('family-1', 'member-1')}>
          remove member
        </button>
        <button
          onClick={() => void onTransferOwnership?.('family-1', 'member-1')}
        >
          transfer ownership
        </button>
      </section>
    ) : null,
}));

import { FamilyContent } from './family-content';

type FamilyChatProps = {
  familyId: string;
  userId: string;
  username: string;
  memberNames: Record<string, string>;
};

const family = {
  id: 'family-1',
  name: 'Graph Grinders',
  created_at: null,
  updated_at: null,
};
const owner = { family_id: 'family-1', user_id: 'owner-1' };
const member = {
  user_id: 'member-1',
  username: 'Member',
  profile_picture: null,
  completed_easy: 0,
  completed_medium: 0,
  completed_hard: 0,
  created_at: null,
  updated_at: null,
};
const challenge = {
  id: 'challenge-1',
  family_id: 'family-1',
  required_easy: 1,
  required_medium: 0,
  required_hard: 0,
  points_easy: 1,
  points_medium: 2,
  points_hard: 3,
  start_date: '2026-12-01',
  end_date: '2026-12-07',
  problem_order: [],
  reward_description: null,
  punishment_description: null,
  created_by: 'owner-1',
  created_at: null,
  updated_at: null,
};

describe('FamilyContent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUser.mockReturnValue({
      id: 'owner-1',
      user_metadata: { username: 'Owner' },
    });
    getFamily.mockResolvedValue(family);
    getFamilyOwner.mockResolvedValue(owner);
    getFamilyAdmins.mockResolvedValue([]);
    getFamilyMembers.mockResolvedValue([member]);
    getChallenges.mockResolvedValue([challenge]);
    getChallengeStandings.mockResolvedValue([
      { user_id: 'member-1', points: 8 },
    ]);
    apiFetch.mockResolvedValue(undefined);
    vi.stubGlobal(
      'confirm',
      vi.fn(() => true),
    );
  });

  // loads the authenticated roster challenge and standings into the family overview
  it('shows the family overview and selected challenge leaderboard', async () => {
    render(<FamilyContent familyId="family-1" />);

    expect(
      await screen.findByRole('heading', { name: 'Graph Grinders' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Member:8')).toBeInTheDocument();
    expect(getFamilyMembers).toHaveBeenCalledWith('family-1');
    expect(getChallengeStandings).toHaveBeenCalledWith(
      'family-1',
      'challenge-1',
    );
    expect(screen.getByRole('button', { name: 'Challenges' })).toHaveAttribute(
      'href',
      '/family/family-1/challenges',
    );
  });

  // passes the signed in member and known roster names to the family chat
  it('connects the family chat to the current family', async () => {
    render(<FamilyContent familyId="family-1" />);

    expect(await screen.findByText('family chat')).toBeInTheDocument();
    expect(familyChat.props).toEqual({
      familyId: 'family-1',
      userId: 'owner-1',
      username: 'Owner',
      memberNames: { 'member-1': 'Member', 'owner-1': 'Owner' },
    });
  });

  // lets an owner remove members and transfer ownership through the connected editor
  it('refreshes family data after owner roster actions', async () => {
    const user = userEvent.setup();
    render(<FamilyContent familyId="family-1" />);

    await user.click(
      await screen.findByRole('button', { name: 'Manage Family' }),
    );
    await user.click(screen.getByRole('button', { name: 'remove member' }));
    await waitFor(() =>
      expect(removeFamilyMember).toHaveBeenCalledWith('family-1', 'member-1'),
    );
    await user.click(
      screen.getByRole('button', { name: 'transfer ownership' }),
    );
    await waitFor(() =>
      expect(transferFamilyOwnership).toHaveBeenCalledWith(
        'family-1',
        'member-1',
      ),
    );
    expect(notifyFamiliesChanged).toHaveBeenCalled();
  });

  // sends each editor management action through its matching family endpoint
  it('refreshes after renaming and changing administrator roles', async () => {
    const user = userEvent.setup();
    render(<FamilyContent familyId="family-1" />);

    await user.click(
      await screen.findByRole('button', { name: 'Manage Family' }),
    );
    await user.click(screen.getByRole('button', { name: 'rename family' }));
    await user.click(screen.getByRole('button', { name: 'promote member' }));
    await user.click(screen.getByRole('button', { name: 'demote member' }));

    await waitFor(() =>
      expect(updateFamily).toHaveBeenCalledWith('family-1', 'Renamed'),
    );
    expect(addFamilyAdmin).toHaveBeenCalledWith('family-1', 'member-1');
    expect(removeFamilyAdmin).toHaveBeenCalledWith('family-1', 'member-1');
  });

  // describes an empty challenge schedule without rendering a challenge selector
  it('shows the no challenge guidance for a family without challenges', async () => {
    getChallenges.mockResolvedValue([]);
    render(<FamilyContent familyId="family-1" />);

    expect(
      await screen.findByText('Create a challenge to start scoring members.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Challenge')).not.toBeInTheDocument();
  });

  // gives administrators management access without owner only deletion controls
  it('shows the appropriate controls for a family administrator', async () => {
    useUser.mockReturnValue({ id: 'admin-1' });
    getFamilyAdmins.mockResolvedValue([
      { family_id: 'family-1', user_id: 'admin-1' },
    ]);
    render(<FamilyContent familyId="family-1" />);

    expect(
      await screen.findByRole('button', { name: 'Manage Family' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Leave Family' }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: 'Leave Family' }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: 'Delete Family' }),
    ).not.toBeInTheDocument();
  });

  // lets a nonowner leave and returns them to the main feed
  it('leaves a family for a regular member', async () => {
    const user = userEvent.setup();
    useUser.mockReturnValue({ id: 'member-1' });
    render(<FamilyContent familyId="family-1" />);

    await user.click(
      await screen.findByRole('button', { name: 'Leave Family' }),
    );
    expect(apiFetch).not.toHaveBeenCalled();
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Leave Family',
      }),
    );
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/user-families/family-1', {
        method: 'DELETE',
      }),
    );
    expect(notifyFamiliesChanged).toHaveBeenCalled();
    expect(routerReplace).toHaveBeenCalledWith('/feed');
  });

  // keeps the member on the overview and reports a failed leave request
  it('reports a leave failure without navigating away', async () => {
    const user = userEvent.setup();
    useUser.mockReturnValue({ id: 'member-1' });
    apiFetch.mockRejectedValue(new Error('unable to leave'));
    render(<FamilyContent familyId="family-1" />);

    await user.click(
      await screen.findByRole('button', { name: 'Leave Family' }),
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Leave Family',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'unable to leave',
    );
    expect(routerReplace).not.toHaveBeenCalled();
  });

  // lets an owner delete the family and returns them to the main feed
  it('deletes a family for its owner', async () => {
    const user = userEvent.setup();
    render(<FamilyContent familyId="family-1" />);

    await user.click(
      await screen.findByRole('button', { name: 'Delete Family' }),
    );
    await waitFor(() => expect(deleteFamily).toHaveBeenCalledWith('family-1'));
    expect(routerReplace).toHaveBeenCalledWith('/feed');
  });

  // shows a retry path when the authenticated family request fails
  it('reports a family loading failure', async () => {
    getFamily.mockRejectedValue(new Error('offline'));
    render(<FamilyContent familyId="family-1" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });
});
