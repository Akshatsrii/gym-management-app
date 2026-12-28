import { Member } from './types';

/** Starts with 0 members; records come from the live backend or admin entry. */
export function createMockMembers(_baseDate = new Date()): Member[] {
  return [];
}

export const MOCK_MEMBERS: Member[] = [];
