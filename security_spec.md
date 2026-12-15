# Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. **User Profile Ownership**: A `/users/{userId}` document may only be read, created, or updated by `request.auth.uid == userId` with a verified email. Listing `/users` is strictly denied.
2. **Problem Ownership**: Every `/problems/{problemId}` document must have `ownerId == request.auth.uid` on creation, and `ownerId` and `createdAt` are immutable on updates.
3. **Submission Relational Integrity (Master Gate)**: A `/problems/{problemId}/submissions/{submissionId}` document cannot exist without an existing parent `/problems/{problemId}` owned by `request.auth.uid`, and `submission.problemId` must match `{problemId}`.
4. **Temporal & Structural Integrity**: `createdAt` and `updatedAt` must equal `request.time`. All string fields and array fields have strict upper bounds; shadow keys are rejected via `hasAll` + `hasOnly` and `affectedKeys().hasOnly(...)`.

## 2. The Dirty Dozen Payloads
1. **Unauthenticated Problem Create**: `auth: null` attempts `create` on `/problems/prob_1` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `auth: { uid: 'u1', token: { email_verified: false } }` attempts `create` on `/problems/prob_1` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: `u1` sends `ownerId: 'u2'` in `/problems/prob_1` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: `u1` sends `{ ...validProblem, isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: `u1` sends `createdAt: new Date('2020-01-01')` instead of `request.time` -> `PERMISSION_DENIED`.
6. **Path ID Poisoning**: `u1` writes to `/problems/bad$id..with..slashes` or a 200-char ID -> `PERMISSION_DENIED`.
7. **Oversized Statement / Denial of Wallet**: `u1` sends `statement` of 15,000 chars (`> 10000`) -> `PERMISSION_DENIED`.
8. **Empty Test Cases Array**: `u1` sends `testCases: []` -> `PERMISSION_DENIED`.
9. **Cross-Tenant List Query**: `u1` queries `/problems` without `where('ownerId', '==', 'u1')` -> `PERMISSION_DENIED`.
10. **Immutable Owner Tampering on Update**: `u1` updates `/problems/prob_1` changing `ownerId` to `'u2'` -> `PERMISSION_DENIED`.
11. **Orphan Submission Create**: `u1` creates submission under `/problems/nonexistent/submissions/sub_1` -> `PERMISSION_DENIED`.
12. **Submission Mutation After Create**: `u1` attempts `update` on `/problems/prob_1/submissions/sub_1` to change `status: 'Accepted'` -> `PERMISSION_DENIED`.
