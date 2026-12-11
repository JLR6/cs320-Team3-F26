import { apiFetch } from './client';

/** GET /families and POST/PATCH responses. Weekly goals belong to challenges. */
export interface Family {
  id: string;
  name: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface FamilyOwner {
  family_id: string;
  user_id: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface FamilyAdmin {
  family_id: string;
  user_id: string;
  created_at: string | null;
}

/** The only editable family field; targets, rewards and punishments moved to challenges. */
export interface FamilyInput {
  name: string;
}

export function getFamilies() {
  return apiFetch<Family[]>('/families');
}

export function getFamily(familyId: string) {
  return apiFetch<Family>(`/families/${encodeURIComponent(familyId)}`);
}

export function createFamily({ name }: FamilyInput) {
  return apiFetch<Family>('/families', {
    method: 'POST',
    body: JSON.stringify({ name: name.trim() }),
  });
}

export function updateFamily(familyId: string, { name }: FamilyInput) {
  return apiFetch<Family>(`/families/${encodeURIComponent(familyId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name: name.trim() }),
  });
}

export function deleteFamily(familyId: string) {
  return apiFetch<void>(`/families/${encodeURIComponent(familyId)}`, {
    method: 'DELETE',
  });
}

export function getFamilyOwner(familyId: string) {
  return apiFetch<FamilyOwner>(
    `/families/${encodeURIComponent(familyId)}/owner`,
  );
}

export function transferFamilyOwnership(
  familyId: string,
  { user_id }: { user_id: string },
) {
  return apiFetch<FamilyOwner>(
    `/families/${encodeURIComponent(familyId)}/owner`,
    {
      method: 'PUT',
      body: JSON.stringify({ user_id }),
    },
  );
}

export function getFamilyAdmins(familyId: string) {
  return apiFetch<FamilyAdmin[]>(
    `/families/${encodeURIComponent(familyId)}/admins`,
  );
}

export function addFamilyAdmin(
  familyId: string,
  { user_id }: { user_id: string },
) {
  return apiFetch<FamilyAdmin>(
    `/families/${encodeURIComponent(familyId)}/admins`,
    {
      method: 'POST',
      body: JSON.stringify({ user_id }),
    },
  );
}

export function removeFamilyAdmin(familyId: string, userId: string) {
  return apiFetch<void>(
    `/families/${encodeURIComponent(familyId)}/admins/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function removeFamilyMember(familyId: string, userId: string) {
  return apiFetch<void>(
    `/families/${encodeURIComponent(familyId)}/members/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    },
  );
}
