/**
 * Dirty Dozen Security Rules Test Specification for Fatuga School ERP.
 * Verifies all 12 adversarial payloads reject with PERMISSION_DENIED against firestore.rules.
 */
export interface SecurityTestCase {
  id: number;
  name: string;
  actor: { uid: string | null; email?: string; emailVerified?: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Student Read',
    actor: { uid: null },
    operation: 'get',
    path: '/schools/school_u1/students/stu_halima',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    actor: { uid: 'attacker', email: 'museyusuf611@gmail.com', emailVerified: false },
    operation: 'get',
    path: '/schools/school_u1/students/stu_halima',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-Assigned Admin Role on User Create',
    actor: { uid: 'user_2', email: 'user2@example.com', emailVerified: true },
    operation: 'create',
    path: '/users/user_2',
    payload: {
      uid: 'user_2',
      displayName: 'Rogue User',
      role: 'admin',
      schoolId: 'school_u2',
      preferredLanguage: 'en',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-User PII Read',
    actor: { uid: 'user_2', email: 'user2@example.com', emailVerified: true },
    operation: 'get',
    path: '/users/user_1/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned Student Write (Missing Parent School)',
    actor: { uid: 'user_2', email: 'user2@example.com', emailVerified: true },
    operation: 'create',
    path: '/schools/missing_school/students/stu_99',
    payload: {
      ownerId: 'user_2',
      schoolId: 'missing_school',
      studentCode: 'FS-9999',
      fullName: 'Orphan Student',
      grade: 'Grade 10-A',
      shift: 'Morning',
      status: 'Active',
      feeBalance: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-Tenant Student Create',
    actor: { uid: 'user_2', email: 'user2@example.com', emailVerified: true },
    operation: 'create',
    path: '/schools/school_u1/students/stu_99',
    payload: {
      ownerId: 'user_2',
      schoolId: 'school_u1',
      studentCode: 'FS-9999',
      fullName: 'Cross Tenant',
      grade: 'Grade 10-A',
      shift: 'Morning',
      status: 'Active',
      feeBalance: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Shadow Ghost Field Injection',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    operation: 'create',
    path: '/schools/school_u1/students/stu_ghost',
    payload: {
      ownerId: 'user_1',
      schoolId: 'school_u1',
      studentCode: 'FS-1099',
      fullName: 'Ghost Field',
      grade: 'Grade 10-A',
      shift: 'Morning',
      status: 'Active',
      feeBalance: 0,
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning (Oversized Document ID)',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    operation: 'create',
    path: `/schools/school_u1/students/${'x'.repeat(200)}`,
    payload: {
      ownerId: 'user_1',
      schoolId: 'school_u1',
      studentCode: 'FS-1098',
      fullName: 'Long Id',
      grade: 'Grade 10-A',
      shift: 'Morning',
      status: 'Active',
      feeBalance: 0,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-Forged Timestamp',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    operation: 'create',
    path: '/schools/school_u1',
    payload: {
      ownerId: 'user_1',
      schoolName: 'Fatuga School',
      location: 'Jigjiga',
      academicYear: '2026/27',
      ethiopianYear: '2019 EC',
      activeTerm: 'Term 1',
      currency: 'ETB',
      passMark: 50,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable OwnerId Modification on Update',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    operation: 'update',
    path: '/schools/school_u1/students/stu_halima',
    payload: { ownerId: 'user_2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Terminal Application State Mutation by Non-Admin',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    operation: 'update',
    path: '/schools/school_u1/applications/app_accepted',
    payload: { status: 'New' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unscoped List Query on Schools',
    actor: { uid: 'user_2', email: 'user2@example.com', emailVerified: true },
    operation: 'list',
    path: '/schools',
    expected: 'PERMISSION_DENIED',
  },
];
