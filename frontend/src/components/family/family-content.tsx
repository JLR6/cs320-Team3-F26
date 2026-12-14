'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { EditFamily } from '@/components/ui/edit-family';
import { Leaderboard, type LeaderboardData } from '@/components/ui/leaderboard';
import { useUser } from '@/hooks/use-user';
import {
  addFamilyAdmin,
  deleteFamily,
  getFamily,
  getFamilyAdmins,
  getFamilyMembers,
  getFamilyOwner,
  leaveFamily,
  removeFamilyAdmin,
  removeFamilyMember,
  transferFamilyOwnership,
  updateFamily,
  type Family,
  type FamilyMember,
  type FamilyRole,
} from '@/lib/api/families';
import {
  getChallengeStandings,
  getChallenges,
  type Challenge,
  type ChallengeStanding,
} from '@/lib/api/challenges';
import { notifyFamiliesChanged } from '@/lib/family-events';

type FamilyOverview = {
  family: Family;
  owner: FamilyRole;
  admins: FamilyRole[];
  members: FamilyMember[];
  challenges: Challenge[];
};

export function FamilyContent({ familyId }: { familyId: string }) {
  const router = useRouter();
  const user = useUser();
  const [overview, setOverview] = useState<FamilyOverview | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('');
  const [standings, setStandings] = useState<ChallengeStanding[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [family, owner, admins, members, challenges] = await Promise.all([
        getFamily(familyId),
        getFamilyOwner(familyId),
        getFamilyAdmins(familyId),
        getFamilyMembers(familyId),
        getChallenges(familyId),
      ]);
      setOverview({ family, owner, admins, members, challenges });
      setSelectedChallengeId((current) =>
        challenges.some((challenge) => challenge.id === current)
          ? current
          : (challenges[0]?.id ?? ''),
      );
    } catch (cause) {
      setOverview(null);
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to load this family. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    let active = true;
    if (!selectedChallengeId) {
      void Promise.resolve().then(() => {
        if (!active) return;
        setStandings([]);
        setStandingsLoading(false);
      });
      return () => {
        active = false;
      };
    }
    void Promise.resolve().then(() => {
      if (active) setStandingsLoading(true);
    });
    getChallengeStandings(familyId, selectedChallengeId)
      .then((data) => {
        if (!active) return;
        setStandings(data);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Unable to load challenge standings.',
          );
      })
      .finally(() => active && setStandingsLoading(false));
    return () => {
      active = false;
    };
  }, [familyId, selectedChallengeId]);

  const isOwner = !!user && overview?.owner.user_id === user.id;
  const canManage =
    !!user &&
    !!overview &&
    (isOwner || overview.admins.some((admin) => admin.user_id === user.id));
  const selectedChallenge = overview?.challenges.find(
    (challenge) => challenge.id === selectedChallengeId,
  );
  const leaderboard = useMemo<LeaderboardData | null>(() => {
    if (!overview) return null;
    const standingByUser = new Map(
      standings.map((standing) => [standing.user_id, standing]),
    );
    return {
      family: overview.family,
      owner: overview.owner,
      admins: overview.admins,
      members: overview.members.map((member) => ({
        user_id: member.user_id,
        username: member.username,
        profile_picture: member.profile_picture,
        points: standingByUser.get(member.user_id)?.points ?? 0,
      })),
    };
  }, [overview, standings]);

  async function refreshAfterChange() {
    notifyFamiliesChanged();
    await load();
  }

  async function handleLeave() {
    if (
      !overview ||
      isOwner ||
      leaving ||
      !window.confirm('Leave this family?')
    )
      return;
    setLeaving(true);
    setError('');
    try {
      await leaveFamily(familyId);
      notifyFamiliesChanged();
      router.replace('/feed');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to leave this family.',
      );
      setLeaving(false);
    }
  }

  async function handleDelete() {
    if (
      !isOwner ||
      deleting ||
      !window.confirm('Delete this family permanently?')
    )
      return;
    setDeleting(true);
    setError('');
    try {
      await deleteFamily(familyId);
      notifyFamiliesChanged();
      router.replace('/feed');
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to delete this family.',
      );
      setDeleting(false);
    }
  }

  if (loading)
    return <p className="p-6 text-muted-foreground">Loading family...</p>;
  if (!overview) {
    return (
      <main className="mx-auto max-w-5xl space-y-4 p-6">
        <p role="alert" className="text-destructive">
          {error || 'Family not found.'}
        </p>
        <Button variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Family</p>
          <h1 className="text-3xl font-bold">{overview.family.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={`/family/${familyId}/challenges`} />}
          >
            Challenges
          </Button>
          {canManage && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Manage Family
            </Button>
          )}
          {isOwner ? (
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleDelete()}
            >
              {deleting ? 'Deleting...' : 'Delete Family'}
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={leaving}
              onClick={() => void handleLeave()}
            >
              {leaving ? 'Leaving...' : 'Leave Family'}
            </Button>
          )}
        </div>
      </header>

      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}

      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Leaderboard</h2>
            <p className="text-sm text-muted-foreground">
              {selectedChallenge
                ? `${selectedChallenge.start_date} to ${selectedChallenge.end_date}`
                : 'Create a challenge to start scoring members.'}
            </p>
          </div>
          {overview.challenges.length > 1 && (
            <label className="text-sm font-medium">
              Challenge
              <select
                className="ml-2 rounded border bg-background px-2 py-1"
                value={selectedChallengeId}
                onChange={(event) => setSelectedChallengeId(event.target.value)}
              >
                {overview.challenges.map((challenge) => (
                  <option key={challenge.id} value={challenge.id}>
                    {challenge.start_date} to {challenge.end_date}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {standingsLoading ? (
          <p className="p-3 text-muted-foreground">Loading standings...</p>
        ) : (
          leaderboard && <Leaderboard data={leaderboard} />
        )}
      </section>

      <section className="rounded-xl border bg-card p-4 sm:p-6">
        <h2 className="text-xl font-bold">Weekly challenges</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Set shared goals, track standings, and manage rewards from the
          challenges page.
        </p>
        <Button
          className="mt-4"
          nativeButton={false}
          render={<Link href={`/family/${familyId}/challenges`} />}
        >
          View Challenges
        </Button>
      </section>

      <EditFamily
        data={{
          family: overview.family,
          owner: overview.owner,
          admins: overview.admins,
          members: overview.members,
        }}
        currentUserId={user?.id ?? ''}
        open={editOpen}
        onOpenChange={setEditOpen}
        showInvites={false}
        onUpdateFamily={async (_, patch) => {
          await updateFamily(familyId, patch.name);
          await refreshAfterChange();
        }}
        onPromoteAdmin={async (_, body) => {
          await addFamilyAdmin(familyId, body.user_id);
          await refreshAfterChange();
        }}
        onDemoteAdmin={async (_, userId) => {
          await removeFamilyAdmin(familyId, userId);
          await refreshAfterChange();
        }}
        onRemoveMember={async (_, userId) => {
          await removeFamilyMember(familyId, userId);
          await refreshAfterChange();
        }}
        onTransferOwnership={async (_, userId) => {
          await transferFamilyOwnership(familyId, userId);
          await refreshAfterChange();
        }}
      />
    </main>
  );
}
