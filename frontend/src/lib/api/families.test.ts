import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addFamilyAdmin,
  createFamily,
  deleteFamily,
  getFamilies,
  getFamily,
  getFamilyAdmins,
  getFamilyOwner,
  removeFamilyAdmin,
  removeFamilyMember,
  transferFamilyOwnership,
  updateFamily,
  type Family,
} from './families';
import { ApiError } from './client';

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({ auth: { getSession } }),
}));

const familyId = '11111111-1111-4111-8111-111111111111';
const userId = '22222222-2222-4222-8222-222222222222';
const family: Family = {
  id: familyId,
  name: 'Graph Grinders',
  created_at: null,
  updated_at: null,
};
const owner = {
  family_id: familyId,
  user_id: userId,
  created_at: null,
  updated_at: null,
};
const admin = { family_id: familyId, user_id: userId, created_at: null };
const fetchMock = vi.fn();

function respond(body: unknown, status = 200) {
  fetchMock.mockResolvedValue(
    new Response(status === 204 ? null : JSON.stringify(body), { status }),
  );
}

function expectRequest(path: string, method = 'GET', body?: object) {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe(`https://api.example.test${path}`);
  expect(options.method ?? 'GET').toBe(method);
  expect(options.headers.get('Authorization')).toBe('Bearer session-token');
  expect(options.body).toBe(
    body === undefined ? undefined : JSON.stringify(body),
  );
  if (body)
    expect(options.headers.get('Content-Type')).toBe('application/json');
}

describe('families API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
    getSession.mockResolvedValue({
      data: { session: { access_token: 'session-token' } },
    });
  });

  it('lists only the current user’s families through the authenticated endpoint', async () => {
    respond([family]);
    expect(await getFamilies()).toEqual([family]);
    expectRequest('/families');
  });

  it('fetches one family', async () => {
    respond(family);
    expect(await getFamily(familyId)).toEqual(family);
    expectRequest(`/families/${familyId}`);
  });

  it('creates a family using only its name even if legacy data is passed', async () => {
    respond(family, 201);
    const legacyInput = {
      name: '  Graph Grinders  ',
      required_easy: 3,
      required_medium: 2,
      required_hard: 1,
      reward_decription: 'Reward',
      punishment_decription: 'Punishment',
      problem_order: [1, 15],
    };
    expect(await createFamily(legacyInput)).toEqual(family);
    expectRequest('/families', 'POST', { name: 'Graph Grinders' });
  });

  it('updates only the family name', async () => {
    respond(family);
    const legacyPatch = { name: ' Graph Grinders ', required_easy: 4 };
    expect(await updateFamily(familyId, legacyPatch)).toEqual(family);
    expectRequest(`/families/${familyId}`, 'PATCH', { name: 'Graph Grinders' });
  });

  it('deletes a family and accepts the empty 204 response', async () => {
    respond(undefined, 204);
    expect(await deleteFamily(familyId)).toBeUndefined();
    expectRequest(`/families/${familyId}`, 'DELETE');
  });

  it('gets the owner', async () => {
    respond(owner);
    expect(await getFamilyOwner(familyId)).toEqual(owner);
    expectRequest(`/families/${familyId}/owner`);
  });

  it('transfers ownership with PUT and a user_id body', async () => {
    respond(owner);
    expect(
      await transferFamilyOwnership(familyId, { user_id: userId }),
    ).toEqual(owner);
    expectRequest(`/families/${familyId}/owner`, 'PUT', { user_id: userId });
  });

  it('gets the admins', async () => {
    respond([admin]);
    expect(await getFamilyAdmins(familyId)).toEqual([admin]);
    expectRequest(`/families/${familyId}/admins`);
  });

  it('promotes a member using POST and a user_id body', async () => {
    respond(admin, 201);
    expect(await addFamilyAdmin(familyId, { user_id: userId })).toEqual(admin);
    expectRequest(`/families/${familyId}/admins`, 'POST', { user_id: userId });
  });

  it('demotes an admin using the admin route', async () => {
    respond(undefined, 204);
    expect(await removeFamilyAdmin(familyId, userId)).toBeUndefined();
    expectRequest(`/families/${familyId}/admins/${userId}`, 'DELETE');
  });

  it('removes a member using the members route', async () => {
    respond(undefined, 204);
    expect(await removeFamilyMember(familyId, userId)).toBeUndefined();
    expectRequest(`/families/${familyId}/members/${userId}`, 'DELETE');
  });

  it.each([401, 403, 404, 409])(
    'preserves %s errors for the caller to display',
    async (status) => {
      respond({ message: 'Family request denied' }, status);
      const request = createFamily({ name: 'Family' });
      await expect(request).rejects.toBeInstanceOf(ApiError);
      await expect(request).rejects.toMatchObject({
        status,
        message: 'Family request denied',
      });
    },
  );
});
