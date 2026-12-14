import { apiFetch } from './client';

/** GET /families and POST/PATCH responses. Weekly goals belong to challenges. */
export interface Family {
  id: string;
  name: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface FamilyInput {
  name: string;
}

export interface FamilyRole {
  family_id: string;
  user_id: string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface FamilyMember {
  user_id: string;
  username: string;
  profile_picture: string | null;
  completed_easy: number;
  completed_medium: number;
  completed_hard: number;
  created_at: string | null;
  updated_at: string | null;
}

/** A display-safe family member returned by GET /families/:familyId/members. */
export const getFamilies = () => apiFetch<Family[]>('/families');
export const getFamily = (familyId: string) =>
  apiFetch<Family>(`/families/${encodeURIComponent(familyId)}`);
export const createFamily = ({ name }: FamilyInput) =>
  apiFetch<Family>('/families', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
export const updateFamily = (familyId: string, name: string) =>
  apiFetch<Family>(`/families/${encodeURIComponent(familyId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
export const deleteFamily = (familyId: string) =>
  apiFetch<void>(`/families/${encodeURIComponent(familyId)}`, {
    method: 'DELETE',
  });
export const getFamilyOwner = (familyId: string) =>
  apiFetch<FamilyRole>(`/families/${encodeURIComponent(familyId)}/owner`);
export const transferFamilyOwnership = (familyId: string, userId: string) =>
  apiFetch<FamilyRole>(`/families/${encodeURIComponent(familyId)}/owner`, {
    method: 'PUT',
    body: JSON.stringify({ user_id: userId }),
  });
export const getFamilyAdmins = (familyId: string) =>
  apiFetch<FamilyRole[]>(`/families/${encodeURIComponent(familyId)}/admins`);
export const getFamilyMembers = (familyId: string) =>
  apiFetch<FamilyMember[]>(`/families/${encodeURIComponent(familyId)}/members`);
export const addFamilyAdmin = (familyId: string, userId: string) =>
  apiFetch<FamilyRole>(`/families/${encodeURIComponent(familyId)}/admins`, {
    method: 'POST',
    body: JSON.stringify({ user_id: userId }),
  });
export const removeFamilyAdmin = (familyId: string, userId: string) =>
  apiFetch<void>(
    `/families/${encodeURIComponent(familyId)}/admins/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
export const removeFamilyMember = (familyId: string, userId: string) =>
  apiFetch<void>(
    `/families/${encodeURIComponent(familyId)}/members/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
  );
export const leaveFamily = (familyId: string) =>
  apiFetch<void>(`/user-families/${encodeURIComponent(familyId)}`, {
    method: 'DELETE',
  });
