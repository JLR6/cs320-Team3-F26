import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('./client', () => ({ apiFetch }));

import {
  addFamilyAdmin,
  createFamily,
  deleteFamily,
  getFamilies,
  getFamily,
  getFamilyAdmins,
  getFamilyOwner,
  getFamilyMembers,
  leaveFamily,
  removeFamilyAdmin,
  removeFamilyMember,
  transferFamilyOwnership,
  updateFamily,
} from './families';

const familyId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';

describe('families api', () => {
  beforeEach(() => vi.clearAllMocks());

  // creating a family sends its name to the authenticated families endpoint
  it('creates a family with its name', async () => {
    apiFetch.mockResolvedValue({ id: familyId, name: 'Graph Grinders' });
    await createFamily({ name: 'Graph Grinders' });
    expect(apiFetch).toHaveBeenCalledWith('/families', {
      method: 'POST',
      body: JSON.stringify({ name: 'Graph Grinders' }),
    });
  });

  // loads family resources and encodes an id that appears in a request path
  it('gets each family resource through its matching endpoint', async () => {
    apiFetch.mockResolvedValue({});
    const id = 'family / one';

    await getFamilies();
    await getFamily(id);
    await getFamilyOwner(id);
    await getFamilyAdmins(id);
    await updateFamily(id, 'Renamed');
    await deleteFamily(id);

    expect(apiFetch).toHaveBeenNthCalledWith(1, '/families');
    expect(apiFetch).toHaveBeenNthCalledWith(2, '/families/family%20%2F%20one');
    expect(apiFetch).toHaveBeenNthCalledWith(
      3,
      '/families/family%20%2F%20one/owner',
    );
    expect(apiFetch).toHaveBeenNthCalledWith(
      4,
      '/families/family%20%2F%20one/admins',
    );
    expect(apiFetch).toHaveBeenNthCalledWith(
      5,
      '/families/family%20%2F%20one',
      { method: 'PATCH', body: JSON.stringify({ name: 'Renamed' }) },
    );
    expect(apiFetch).toHaveBeenNthCalledWith(
      6,
      '/families/family%20%2F%20one',
      { method: 'DELETE' },
    );
  });

  // loading a roster uses the authenticated family members endpoint
  it('gets the family roster', async () => {
    apiFetch.mockResolvedValue([]);
    await getFamilyMembers(familyId);
    expect(apiFetch).toHaveBeenCalledWith(`/families/${familyId}/members`);
  });

  // role changes and leaving use the matching authenticated family routes
  it('uses the existing role and membership routes for management', async () => {
    apiFetch.mockResolvedValue(undefined);
    await addFamilyAdmin(familyId, userId);
    await transferFamilyOwnership(familyId, userId);
    await removeFamilyAdmin(familyId, userId);
    await leaveFamily(familyId);

    expect(apiFetch).toHaveBeenNthCalledWith(
      1,
      `/families/${familyId}/admins`,
      {
        method: 'POST',
        body: JSON.stringify({ user_id: userId }),
      },
    );
    expect(apiFetch).toHaveBeenNthCalledWith(2, `/families/${familyId}/owner`, {
      method: 'PUT',
      body: JSON.stringify({ user_id: userId }),
    });
    expect(apiFetch).toHaveBeenNthCalledWith(
      3,
      `/families/${familyId}/admins/${userId}`,
      { method: 'DELETE' },
    );
    expect(apiFetch).toHaveBeenNthCalledWith(4, `/user-families/${familyId}`, {
      method: 'DELETE',
    });
  });

  // removing a member uses the authenticated family member route
  it('removes a family member', async () => {
    apiFetch.mockResolvedValue(undefined);
    await removeFamilyMember(familyId, userId);
    expect(apiFetch).toHaveBeenCalledWith(
      `/families/${familyId}/members/${userId}`,
      { method: 'DELETE' },
    );
  });
});
