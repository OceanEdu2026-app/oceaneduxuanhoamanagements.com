/**
 * Phase 0 TDD Specification for Ocean EDU v1.4 Firestore Security Rules.
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on oceanClasses',
    operation: 'get',
    path: '/oceanClasses/cls_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoof on oceanModules/books',
    operation: 'create',
    path: '/oceanModules/books',
    auth: { uid: 'spoof_1', email: 'projectmkel664@gmail.com', email_verified: false },
    payload: { workspaceId: 'ocean_default', moduleKey: 'books', payload: {}, updatedAtMs: 1, updatedByUid: 'spoof_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-member verified user reading oceanClasses',
    operation: 'get',
    path: '/oceanClasses/cls_1',
    auth: { uid: 'stranger_1', email: 'stranger@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow ghost field injection on oceanClasses',
    operation: 'create',
    path: '/oceanClasses/cls_1',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    payload: {
      workspaceId: 'ocean_default',
      classId: 'cls_1',
      code: 'XH_KIDS1_K1A',
      program: 'KIDS',
      payload: {},
      updatedAtMs: 1,
      updatedByUid: 'admin_1',
      ghostFlag: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Non-admin member escalating privilege in cloudMembers',
    operation: 'create',
    path: '/cloudMembers/member_example_com',
    auth: { uid: 'member_1', email: 'member@example.com', email_verified: true },
    payload: {
      email: 'member@example.com',
      displayName: 'Member',
      role: 'admin',
      active: true,
      workspaceId: 'ocean_default',
      addedByUid: 'member_1',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Non-admin member tampering oceanAdminConfig/accounts',
    operation: 'update',
    path: '/oceanAdminConfig/accounts',
    auth: { uid: 'member_1', email: 'member@example.com', email_verified: true },
    payload: { payload: { accounts: [] }, updatedAtMs: 2, updatedByUid: 'member_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'ID poisoning on oceanClasses document ID',
    operation: 'create',
    path: '/oceanClasses/bad..id$poison',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Identity spoofing updatedByUid on oceanClassRemarks',
    operation: 'create',
    path: '/oceanClassRemarks/cls_1',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    payload: {
      workspaceId: 'ocean_default',
      classId: 'cls_1',
      attendance: {},
      remarks: {},
      updatedAtMs: 1,
      updatedByUid: 'other_uid',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable createdAt mutation on oceanModules/books',
    operation: 'update',
    path: '/oceanModules/books',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Forged client timestamp on updatedAt',
    operation: 'update',
    path: '/oceanClasses/cls_1',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    payload: { updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Invalid moduleKey outside enum allowlist',
    operation: 'create',
    path: '/oceanModules/evil_segment',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    payload: { workspaceId: 'ocean_default', moduleKey: 'evil_segment', payload: {}, updatedAtMs: 1, updatedByUid: 'admin_1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Forbidden list query on oceanAdminConfig',
    operation: 'list',
    path: '/oceanAdminConfig',
    auth: { uid: 'admin_1', email: 'projectmkel664@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
