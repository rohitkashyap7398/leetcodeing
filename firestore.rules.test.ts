/**
 * Firestore Security Rules Verification Suite (Dirty Dozen Adversarial Spec)
 * Validates every invariant declared in security_spec.md against firestore.rules.
 */

export interface DirtyDozenCase {
  id: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject unauthenticated problem creation',
  },
  {
    id: 'DD-02',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject write when email_verified is false',
  },
  {
    id: 'DD-03',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject problem creation with spoofed ownerId',
  },
  {
    id: 'DD-04',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject shadow field injection (isAdmin: true)',
  },
  {
    id: 'DD-05',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject forged client timestamp not matching request.time',
  },
  {
    id: 'DD-06',
    targetPath: '/problems/bad$id_over_128_chars',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject invalid document ID via isValidId',
  },
  {
    id: 'DD-07',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject oversized statement exceeding 10000 chars',
  },
  {
    id: 'DD-08',
    targetPath: '/problems/prob_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject problem with empty testCases list',
  },
  {
    id: 'DD-09',
    targetPath: '/problems',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'Reject unscoped list query missing ownerId filter',
  },
  {
    id: 'DD-10',
    targetPath: '/problems/prob_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Reject update attempting to mutate immutable ownerId',
  },
  {
    id: 'DD-11',
    targetPath: '/problems/nonexistent/submissions/sub_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Reject orphan submission without parent problem',
  },
  {
    id: 'DD-12',
    targetPath: '/problems/prob_1/submissions/sub_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Reject mutation of immutable submission record',
  },
];
