import { apiFetch } from './client';

export interface Challenge {
  id: string;
  family_id: string;
  required_easy: number;
  required_medium: number;
  required_hard: number;
  /** Points per solved problem of each difficulty (backend defaults 1 / 2 / 3). */
  points_easy: number;
  points_medium: number;
  points_hard: number;
  start_date: string;
  end_date: string;
  reward_description: string;
  punishment_description: string;
  problem_order: number[];
  created_by: string;
  created_at: string | null;
  updated_at: string | null;
}

export type ChallengeInput = Partial<
  Pick<
    Challenge,
    | 'required_easy'
    | 'required_medium'
    | 'required_hard'
    | 'points_easy'
    | 'points_medium'
    | 'points_hard'
    | 'start_date'
    | 'end_date'
    | 'reward_description'
    | 'punishment_description'
    | 'problem_order'
  >
>;

/**
 * One family member's result in a challenge (GET .../standings).
 * status: completed = met every target (gets the reward), failed = challenge ended
 * without meeting them (gets the punishment), in_progress = neither yet.
 */
export interface ChallengeStanding {
  user_id: string;
  solved_easy: number;
  solved_medium: number;
  solved_hard: number;
  points: number;
  /** 1 = most points; ties share a rank. */
  rank: number;
  status: 'completed' | 'in_progress' | 'failed';
  /** Reward text if completed, punishment text if failed, otherwise null. */
  outcome: string | null;
}

export function getChallenges(familyId: string) {
  return apiFetch<Challenge[]>(`/families/${familyId}/challenges`);
}

export function createChallenge(familyId: string, input: ChallengeInput) {
  return apiFetch<Challenge>(`/families/${familyId}/challenges`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateChallenge(
  familyId: string,
  challengeId: string,
  input: ChallengeInput,
) {
  return apiFetch<Challenge>(
    `/families/${familyId}/challenges/${challengeId}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  );
}

export function deleteChallenge(familyId: string, challengeId: string) {
  return apiFetch<void>(`/families/${familyId}/challenges/${challengeId}`, {
    method: 'DELETE',
  });
}

/** Points, rank and reward/punishment for every member, most points first. */
export function getChallengeStandings(familyId: string, challengeId: string) {
  return apiFetch<ChallengeStanding[]>(
    `/families/${familyId}/challenges/${challengeId}/standings`,
  );
}
