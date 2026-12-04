// © 2026 typeof (Scolup) | Licensed under AGPL 3.0
import { type EdContext } from './context';
import { EdAuthError } from './errors';
import type { Account } from '../types';
import type { FetchOptions } from './fetch';

export function notLoggedInError(): EdAuthError {
  return new EdAuthError(
    'Not logged in. Call login() before using account-specific features.',
    'NOT_LOGGED_IN',
  );
}

/** Thrown when the session changed (logout, account switch, destroy) mid-flight. */
export function sessionEndedError(): EdAuthError {
  return new EdAuthError('Session ended while the request was in flight', 'SESSION_ENDED');
}

const ACCOUNT_SEGMENTS: Record<string, string> = {
  E: 'eleves',
  '1': 'familles',
  '2': 'familles',
  F: 'familles',
  P: 'enseignants',
  A: 'personnels',
  T: 'tuteurs',
  W: 'W',
};

/** `{typeSegment}` of an account type, as documented in the path-segments reference. */
export function accountSegment(typeCompte: string | undefined): string {
  return (typeCompte && ACCOUNT_SEGMENTS[typeCompte]) || 'eleves';
}

/**
 * `{type}` letter of the student-scoped routes (timetable, iCal, timeline, cloud).
 * Family accounts read their student's data, so they use the `E` routes; numeric
 * types (`1`, `2`) are not valid path segments there.
 */
export function accountLetter(typeCompte: string | undefined): string {
  if (!typeCompte || typeCompte === '1' || typeCompte === '2' || typeCompte === 'F') return 'E';
  return typeCompte;
}

export function requireCurrentAccount(ctx: EdContext): Account {
  const account = ctx.account;

  if (!account) {
    throw notLoggedInError();
  }

  return account;
}

export function postOptions<T extends FetchOptions = FetchOptions>(
  body: unknown,
  options: T = {} as T,
): T {
  return {
    method: 'POST',
    body,
    ...options,
  } as T;
}
