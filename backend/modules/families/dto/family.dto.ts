/**
 * Input validation for the /families endpoints.
 *
 * Request bodies arrive as untyped JSON (`unknown`). Each parse function checks the
 * input, throws 400 Bad Request with a readable message if anything is wrong, and
 * otherwise returns a typed object. Same "parse function" pattern as posts and problems.
 *
 * Field names match the columns of public.families. The weekly target (required counts,
 * reward and punishment) now lives on each challenge instead: see modules/challenges and
 * supabase/migrations/20261208120000_move_requirements_to_challenges.sql.
 */
import { BadRequestException } from '@nestjs/common';

/** Fields that can be changed on update. */
export interface UpdateFamilyDto {
  name?: string;
}

/** POST /families body after validation. */
export interface CreateFamilyDto {
  name: string;
}

/** Body for transferring ownership or adding an admin: `{ "user_id": "<uuid>" }`. */
export interface UserIdDto {
  user_id: string;
}

// The database column is varchar(100).
const MAX_NAME_LENGTH = 100;

// Fields that moved to challenges. Sending one gets a message pointing to the right place.
const MOVED_TO_CHALLENGES = [
  'required_easy',
  'required_medium',
  'required_hard',
  'reward_decription',
  'punishment_decription',
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a JSON object like { ... }; false for null, arrays, strings and numbers. */
function isPlainObject(body: unknown): body is Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body);
}

/** Name must be non-blank after trimming and at most 100 characters. */
function parseName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > MAX_NAME_LENGTH) {
    throw new BadRequestException(`name must be 1-${MAX_NAME_LENGTH} characters`);
  }
  return value.trim();
}

/**
 * Validates every field present in the body. Unknown fields (like `id`, `created_at`, or a
 * typo) are rejected rather than ignored, so clients can't set columns they shouldn't and
 * mistakes fail loudly.
 */
function parseFields(body: Record<string, unknown>): UpdateFamilyDto {
  const result: UpdateFamilyDto = {};
  for (const [field, value] of Object.entries(body)) {
    if (field === 'name') {
      result.name = parseName(value);
    } else if (MOVED_TO_CHALLENGES.includes(field)) {
      throw new BadRequestException(
        `${field} is now set on each weekly challenge (POST /families/:familyId/challenges)`,
      );
    } else {
      throw new BadRequestException(`Unsupported family field: ${field}`);
    }
  }
  return result;
}

/** Validates a POST /families body: `{ "name": "..." }`. */
export function parseCreateFamily(body: unknown): CreateFamilyDto {
  if (!isPlainObject(body)) {
    throw new BadRequestException('Provide a family object');
  }
  const fields = parseFields(body);
  if (fields.name === undefined) {
    throw new BadRequestException('name is required');
  }
  return { name: fields.name };
}

/** Validates a PATCH /families/:familyId body: currently just `{ "name": "..." }`. */
export function parseUpdateFamily(body: unknown): UpdateFamilyDto {
  if (!isPlainObject(body) || !Object.keys(body).length) {
    throw new BadRequestException('Provide at least one family field');
  }
  return parseFields(body);
}

/**
 * Validates a body that names one user: exactly `{ "user_id": "<uuid>" }`.
 * Used by PUT /families/:familyId/owner (transfer) and POST /families/:familyId/admins.
 */
export function parseUserIdBody(body: unknown): UserIdDto {
  if (!isPlainObject(body)) {
    throw new BadRequestException('Provide an object with user_id');
  }
  for (const field of Object.keys(body)) {
    if (field !== 'user_id') throw new BadRequestException(`Unsupported field: ${field}`);
  }
  if (typeof body.user_id !== 'string' || !UUID.test(body.user_id)) {
    throw new BadRequestException('user_id must be a UUID');
  }
  return { user_id: body.user_id };
}
