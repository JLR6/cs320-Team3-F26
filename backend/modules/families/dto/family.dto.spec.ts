/**
 * Tests for the request-body validation in family.dto.ts.
 *
 * These are plain functions, so nothing is faked: each test passes a body in and checks
 * either the cleaned-up result (defaults filled in, text trimmed) or that a 400
 * BadRequestException is thrown. Rejection cases use it.each tables so every rule
 * (missing name, out-of-range counts, unknown fields, ...) is listed in one place.
 */
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { parseUserIdBody, parseCreateFamily, parseUpdateFamily } from './family.dto';

const USER_ID = '22222222-2222-4222-8222-222222222222';

// POST /families body: just a name. The weekly target is set on each challenge now.
describe('parseCreateFamily', () => {
  it('accepts a name and trims it', () => {
    expect(parseCreateFamily({ name: '  Graph Grinders  ' })).toEqual({ name: 'Graph Grinders' });
  });

  it('accepts a name of exactly 100 characters', () => {
    expect(parseCreateFamily({ name: 'x'.repeat(100) }).name).toHaveLength(100);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'family'],
    ['a missing name', {}],
    ['a non-string name', { name: 5 }],
    ['a blank name', { name: '   ' }],
    ['a name over 100 characters', { name: 'x'.repeat(101) }],
    ['an unknown field', { name: 'A', id: USER_ID }],
  ])('rejects %s', (_label, body) => {
    expect(() => parseCreateFamily(body)).toThrow(BadRequestException);
  });

  // These used to be family fields; they moved to challenges.
  it.each(['required_easy', 'required_medium', 'required_hard', 'reward_decription', 'punishment_decription'])(
    'rejects %s with a message pointing to challenges',
    (field) => {
      expect(() => parseCreateFamily({ name: 'A', [field]: 1 })).toThrow(
        `${field} is now set on each weekly challenge (POST /families/:familyId/challenges)`,
      );
    },
  );

  it('names the problem field in the error message', () => {
    expect(() => parseCreateFamily({ name: 'A', owner: 'me' })).toThrow('Unsupported family field: owner');
    expect(() => parseCreateFamily({})).toThrow('name is required');
  });
});

// PATCH /families/:familyId body: currently just the name.
describe('parseUpdateFamily', () => {
  it('accepts a new name and trims it', () => {
    expect(parseUpdateFamily({ name: ' New name ' })).toEqual({ name: 'New name' });
  });

  it.each([
    ['an empty object', {}],
    ['null', null],
    ['an array', [{ name: 'A' }]],
    ['a blank name', { name: '' }],
    ['a field that moved to challenges', { required_easy: 2 }],
    ['an unknown field', { created_at: '2026-01-01' }],
  ])('rejects %s', (_label, body) => {
    expect(() => parseUpdateFamily(body)).toThrow(BadRequestException);
  });
});

// { user_id } body for transferring ownership and adding admins.
describe('parseUserIdBody', () => {
  it('accepts a user_id UUID', () => {
    expect(parseUserIdBody({ user_id: USER_ID })).toEqual({ user_id: USER_ID });
  });

  it('names the unsupported field in the error message', () => {
    expect(() => parseUserIdBody({ user_id: USER_ID, role: 'admin' })).toThrow('Unsupported field: role');
  });

  it.each([
    ['null', null],
    ['an array', [USER_ID]],
    ['a missing user_id', {}],
    ['a non-UUID user_id', { user_id: 'not-a-uuid' }],
    ['a numeric user_id', { user_id: 42 }],
    ['an extra field', { user_id: USER_ID, family_id: USER_ID }],
  ])('rejects %s', (_label, body) => {
    expect(() => parseUserIdBody(body)).toThrow(BadRequestException);
  });
});
