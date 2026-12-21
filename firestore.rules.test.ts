/**
 * Security Rules Verification Suite (Phase 0 TDD Harness)
 * Maps the 12 "Dirty Dozen" adversarial payloads from security_spec.md against
 * the production rules invariants in firestore.rules.
 */

export interface AdversarialCase {
  id: string;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedBy: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated Profile Read',
    path: '/users/userA/profiles/prof1',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedOwner(userId) requires request.auth != null',
  },
  {
    id: 'DD-02',
    name: 'Cross-User PII Read on /users/{userId}',
    path: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isVerifiedOwner(userId) requires request.auth.uid == userId',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Account Create',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: false },
    payload: { ownerId: 'userA', email: 'a@example.com' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'request.auth.token.email_verified == true',
  },
  {
    id: 'DD-04',
    name: 'Identity Spoofing (ownerId mismatch)',
    path: '/users/userA/profiles/prof1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', name: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidProfile checks data.ownerId == request.auth.uid',
  },
  {
    id: 'DD-05',
    name: 'Shadow Field Injection (isAdmin: true)',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidUser checks data.keys().hasOnly([...])',
  },
  {
    id: 'DD-06',
    name: 'Client Timestamp Forgery',
    path: '/users/userA/profiles/prof1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'incoming().createdAt == request.time',
  },
  {
    id: 'DD-07',
    name: 'Immortal Field Update (createdAt / ownerId)',
    path: '/users/userA/profiles/prof1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userB', createdAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'affectedKeys().hasOnly(...) excludes ownerId and createdAt',
  },
  {
    id: 'DD-08',
    name: 'Path ID Poisoning',
    path: '/users/userA/profiles/bad$id.with.dots',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidId(profileId) regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 'DD-09',
    name: 'Denial-of-Wallet Oversized String',
    path: '/users/userA/profiles/prof1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', notes: 'x'.repeat(2500) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.notes.size() <= 2000',
  },
  {
    id: 'DD-10',
    name: 'Coordinate & Date Pattern Poisoning',
    path: '/users/userA/profiles/prof1',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', latitude: 999, birthDate: '15/05/1990' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'latitude >= -89.9 && latitude <= 89.9 && birthDate.matches(...)',
  },
  {
    id: 'DD-11',
    name: 'Worksheet Array Overflow & Invalid Widget',
    path: '/users/userA/worksheets/default',
    operation: 'create',
    auth: { uid: 'userA', emailVerified: true },
    payload: { ownerId: 'userA', layoutWidgets: ['D1', 'INVALID_WIDGET'] },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'data.layoutWidgets.hasOnly([...]) && size() <= 12',
  },
  {
    id: 'DD-12',
    name: 'Orphaned Subcollection Write Without Parent /users/{userId}',
    path: '/users/userNew/profiles/prof1',
    operation: 'create',
    auth: { uid: 'userNew', emailVerified: true },
    payload: { ownerId: 'userNew' },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'parentUserExists(userId) via exists(/databases/$(database)/documents/users/$(userId))',
  },
  {
    id: 'DD-13',
    name: 'Ghost Dosha Key Injection in doshaRituals',
    path: '/users/userA/profiles/prof1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { doshaRituals: { 'UNKNOWN-DOSHA': { performed: true, performedDate: '2026-12-20', remarks: 'ok', updatedAt: '2026-12-20T00:00:00Z' } } },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDoshaRitualsMap(data.doshaRituals) enforces canonical Dosha ID allowlist',
  },
  {
    id: 'DD-14',
    name: 'Dosha Ritual Remarks Length Exhaustion',
    path: '/users/userA/profiles/prof1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { doshaRituals: { 'DOSHA-SADESATI-17': { performed: true, performedDate: '2026-12-20', remarks: 'r'.repeat(1200), updatedAt: '2026-12-20T00:00:00Z' } } },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidDoshaRitualEntry enforces remarks.size() <= 1000',
  },
  {
    id: 'DD-15',
    name: 'Planned Ritual Invalid Status Enum & Notes Overflow',
    path: '/users/userA/plannedRituals/rit1',
    operation: 'update',
    auth: { uid: 'userA', emailVerified: true },
    payload: { status: 'invalid_state', notes: 'n'.repeat(1200) },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'isValidPlannedRitual enforces status in [planned, performed] and notes.size() <= 1000',
  },
  {
    id: 'DD-16',
    name: 'Planned Ritual Cross-User List Attempt',
    path: '/users/userA/plannedRituals',
    operation: 'list',
    auth: { uid: 'userB', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedBy: 'allow list requires isVerifiedOwner(userId) && resource.data.ownerId == request.auth.uid',
  },
];
