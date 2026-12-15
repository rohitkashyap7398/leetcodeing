import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { createStarterProblems } from '../data/starterProblems';
import type {
  Difficulty,
  Problem,
  ProblemStatus,
  StudentProfile,
  Submission,
  SubmissionStatus,
  TestCase,
} from '../types/dsa';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_PROBLEMS_KEY = 'algodraft_local_problems_v1';
const LOCAL_SUBMISSIONS_KEY = 'algodraft_local_submissions_v1';
const LOCAL_STUDENT_PROFILE_KEY_PREFIX = 'algodraft_student_profile_v1_';
const ACTIVE_PHONE_KEY_STORAGE = 'algodraft_active_phone_key_v1';

export function normalizePhoneAccountKey(phoneInput: string): string {
  const digits = phoneInput.replace(/\D/g, '');
  if (digits.length < 10) return '';
  const canonical = digits.length === 10 ? `91${digits}` : digits;
  return `phone_${canonical}`;
}

export function getActivePhoneAccountKey(): string {
  try {
    return localStorage.getItem(ACTIVE_PHONE_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function setActivePhoneAccountKey(accountKey: string): void {
  try {
    if (accountKey) {
      localStorage.setItem(ACTIVE_PHONE_KEY_STORAGE, accountKey);
    } else {
      localStorage.removeItem(ACTIVE_PHONE_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function sanitizeIdentifier(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9_$]/g, '');
  if (!cleaned || !/^[a-zA-Z_$]/.test(cleaned)) {
    return 'solve';
  }
  return cleaned.slice(0, 64);
}

function clampString(value: string, maxLen: number): string {
  return (value ?? '').slice(0, maxLen);
}

function sanitizeTestCases(testCases: TestCase[]): TestCase[] {
  const list = Array.isArray(testCases) ? testCases : [];
  const trimmed = list.slice(0, 25).map((tc, idx) => ({
    id: tc.id ? clampString(tc.id, 64) : `tc_${idx + 1}`,
    argsText: clampString(tc.argsText ?? '', 2000),
    expectedText: clampString(tc.expectedText ?? '', 2000),
    explanation: clampString(tc.explanation ?? '', 1000),
  }));
  if (trimmed.length === 0) {
    return [
      {
        id: 'tc_1',
        argsText: '[]',
        expectedText: '[]',
        explanation: '',
      },
    ];
  }
  return trimmed;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

function getProblemsStorageKey(accountKey?: string): string {
  return accountKey && accountKey !== 'local'
    ? `${LOCAL_PROBLEMS_KEY}_${accountKey}`
    : LOCAL_PROBLEMS_KEY;
}

function getSubmissionsStorageKey(accountKey?: string): string {
  return accountKey && accountKey !== 'local'
    ? `${LOCAL_SUBMISSIONS_KEY}_${accountKey}`
    : LOCAL_SUBMISSIONS_KEY;
}

export function loadLocalProblems(accountKey?: string): Problem[] {
  const key = getProblemsStorageKey(accountKey);
  const owner = accountKey || 'local';
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = createStarterProblems(owner);
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    const seeded = createStarterProblems(owner);
    localStorage.setItem(key, JSON.stringify(seeded));
    return seeded;
  } catch {
    return createStarterProblems(owner);
  }
}

export function saveLocalProblems(
  problems: Problem[],
  accountKey?: string
): void {
  try {
    localStorage.setItem(
      getProblemsStorageKey(accountKey),
      JSON.stringify(problems)
    );
  } catch {
    // Ignore localStorage quota failures
  }
}

export function loadLocalSubmissions(
  problemId: string,
  accountKey?: string
): Submission[] {
  try {
    const raw = localStorage.getItem(getSubmissionsStorageKey(accountKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, Submission[]>;
    return Array.isArray(parsed[problemId]) ? parsed[problemId] : [];
  } catch {
    return [];
  }
}

export function saveLocalSubmission(
  problemId: string,
  submission: Submission,
  accountKey?: string
): Submission[] {
  const key = getSubmissionsStorageKey(accountKey);
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Submission[]>) : {};
    const existing = Array.isArray(parsed[problemId]) ? parsed[problemId] : [];
    const next = [submission, ...existing].slice(0, 25);
    parsed[problemId] = next;
    localStorage.setItem(key, JSON.stringify(parsed));
    return next;
  } catch {
    return [submission];
  }
}

export function emptyStudentProfile(): StudentProfile {
  return {
    studentName: '',
    phoneNumber: '',
    phoneVerified: false,
    collegeName: '',
    email: '',
    photoDataUrl: '',
  };
}

export function loadLocalStudentProfile(uid?: string): StudentProfile {
  try {
    const key = `${LOCAL_STUDENT_PROFILE_KEY_PREFIX}${uid || 'local'}`;
    const raw = localStorage.getItem(key);
    if (!raw) return emptyStudentProfile();
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    return {
      studentName: clampString(parsed.studentName ?? '', 100),
      phoneNumber: clampString(parsed.phoneNumber ?? '', 24),
      phoneVerified: Boolean(parsed.phoneVerified),
      collegeName: clampString(parsed.collegeName ?? '', 160),
      email: clampString(parsed.email ?? '', 160),
      photoDataUrl: typeof parsed.photoDataUrl === 'string' ? parsed.photoDataUrl : '',
    };
  } catch {
    return emptyStudentProfile();
  }
}

export function saveLocalStudentProfile(
  profile: StudentProfile,
  uid?: string
): void {
  try {
    const key = `${LOCAL_STUDENT_PROFILE_KEY_PREFIX}${uid || 'local'}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        studentName: clampString(profile.studentName ?? '', 100),
        phoneNumber: clampString(profile.phoneNumber ?? '', 24),
        phoneVerified: Boolean(profile.phoneVerified),
        collegeName: clampString(profile.collegeName ?? '', 160),
        email: clampString(profile.email ?? '', 160),
        photoDataUrl: profile.photoDataUrl ?? '',
      })
    );
  } catch {
    // Ignore localStorage quota failures
  }
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  phoneNumber = '',
  phoneVerified = false,
  collegeName = ''
): Promise<void> {
  const path = `users/${uid}`;
  const safeName = clampString(displayName || 'Student', 100);
  const safeEmail = clampString(email || '', 160);
  const safePhone = clampString(phoneNumber || '', 24);
  const safeCollege = clampString(collegeName || '', 160);
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeName,
        email: safeEmail,
        phoneNumber: safePhone,
        phoneVerified: Boolean(phoneVerified),
        collegeName: safeCollege,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      const nextName = safeName || String(data.displayName ?? 'Student');
      const nextEmail = safeEmail || String(data.email ?? '');
      const nextPhone = safePhone || String(data.phoneNumber ?? '');
      const nextPhoneVerified =
        typeof data.phoneVerified === 'boolean'
          ? Boolean(phoneVerified || data.phoneVerified)
          : Boolean(phoneVerified);
      const nextCollege = safeCollege || String(data.collegeName ?? '');

      if (
        data.displayName !== nextName ||
        data.email !== nextEmail ||
        data.phoneNumber !== nextPhone ||
        data.phoneVerified !== nextPhoneVerified ||
        data.collegeName !== nextCollege
      ) {
        await updateDoc(ref, {
          displayName: nextName,
          email: nextEmail,
          phoneNumber: nextPhone,
          phoneVerified: nextPhoneVerified,
          collegeName: nextCollege,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudStudentProfile(
  uid: string
): Promise<StudentProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      studentName: String(data.displayName ?? ''),
      email: String(data.email ?? ''),
      phoneNumber: String(data.phoneNumber ?? ''),
      phoneVerified: Boolean(data.phoneVerified),
      collegeName: String(data.collegeName ?? ''),
      photoDataUrl: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudStudentProfile(
  uid: string,
  profile: StudentProfile
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeName = clampString(profile.studentName.trim() || 'Student', 100);
  const safeEmail = clampString(profile.email.trim(), 160);
  const safePhone = clampString(profile.phoneNumber.trim(), 24);
  const safeCollege = clampString(profile.collegeName.trim(), 160);
  const safeVerified = Boolean(profile.phoneVerified);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeName,
        email: safeEmail,
        phoneNumber: safePhone,
        phoneVerified: safeVerified,
        collegeName: safeCollege,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeName,
        email: safeEmail,
        phoneNumber: safePhone,
        phoneVerified: safeVerified,
        collegeName: safeCollege,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudProblems(uid: string): Promise<Problem[]> {
  const path = 'problems';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items: Problem[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? 'Untitled Problem'),
        statement: String(data.statement ?? ''),
        topic: String(data.topic ?? 'Custom'),
        difficulty: (data.difficulty as Difficulty) || 'Easy',
        status: (data.status as ProblemStatus) || 'Unsolved',
        functionName: String(data.functionName ?? 'solve'),
        paramsText: String(data.paramsText ?? 'input'),
        starterCode: String(data.starterCode ?? ''),
        currentCode: String(data.currentCode ?? ''),
        constraints: String(data.constraints ?? ''),
        notes: String(data.notes ?? ''),
        timeComplexity: String(data.timeComplexity ?? ''),
        spaceComplexity: String(data.spaceComplexity ?? ''),
        testCases: Array.isArray(data.testCases) ? data.testCases : [],
        lastRuntimeMs: typeof data.lastRuntimeMs === 'number' ? data.lastRuntimeMs : 0,
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudProblem(
  uid: string,
  problem: Omit<Problem, 'id' | 'ownerId' | 'createdAtMs' | 'updatedAtMs'>
): Promise<Problem> {
  const id = makeSafeId('prob');
  const path = `problems/${id}`;
  const payload = {
    ownerId: uid,
    title: clampString(problem.title.trim() || 'Untitled Problem', 160),
    statement: clampString(problem.statement.trim() || 'Describe your problem here.', 10000),
    topic: clampString(problem.topic.trim() || 'Custom', 48),
    difficulty: problem.difficulty,
    status: problem.status,
    functionName: sanitizeIdentifier(problem.functionName),
    paramsText: clampString(problem.paramsText, 200),
    starterCode: clampString(problem.starterCode, 15000),
    currentCode: clampString(problem.currentCode, 20000),
    constraints: clampString(problem.constraints, 2000),
    notes: clampString(problem.notes, 10000),
    timeComplexity: clampString(problem.timeComplexity, 64),
    spaceComplexity: clampString(problem.spaceComplexity, 64),
    testCases: sanitizeTestCases(problem.testCases),
    lastRuntimeMs: Math.min(60000, Math.max(0, Math.round(problem.lastRuntimeMs || 0))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'problems', id), payload);
    const now = Date.now();
    return {
      ...payload,
      id,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudCodeDraft(
  problemId: string,
  currentCode: string
): Promise<void> {
  const path = `problems/${problemId}`;
  try {
    await updateDoc(doc(db, 'problems', problemId), {
      currentCode: clampString(currentCode, 20000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudRunStatus(
  problemId: string,
  currentCode: string,
  status: ProblemStatus,
  lastRuntimeMs: number
): Promise<void> {
  const path = `problems/${problemId}`;
  try {
    await updateDoc(doc(db, 'problems', problemId), {
      currentCode: clampString(currentCode, 20000),
      status,
      lastRuntimeMs: Math.min(60000, Math.max(0, Math.round(lastRuntimeMs))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudNotes(
  problemId: string,
  notes: string,
  timeComplexity: string,
  spaceComplexity: string
): Promise<void> {
  const path = `problems/${problemId}`;
  try {
    await updateDoc(doc(db, 'problems', problemId), {
      notes: clampString(notes, 10000),
      timeComplexity: clampString(timeComplexity, 64),
      spaceComplexity: clampString(spaceComplexity, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudProblemDefinition(
  problemId: string,
  updates: Pick<
    Problem,
    | 'title'
    | 'statement'
    | 'topic'
    | 'difficulty'
    | 'functionName'
    | 'paramsText'
    | 'starterCode'
    | 'currentCode'
    | 'constraints'
    | 'testCases'
  >
): Promise<void> {
  const path = `problems/${problemId}`;
  try {
    await updateDoc(doc(db, 'problems', problemId), {
      title: clampString(updates.title.trim() || 'Untitled Problem', 160),
      statement: clampString(updates.statement.trim() || 'Describe your problem here.', 10000),
      topic: clampString(updates.topic.trim() || 'Custom', 48),
      difficulty: updates.difficulty,
      functionName: sanitizeIdentifier(updates.functionName),
      paramsText: clampString(updates.paramsText, 200),
      starterCode: clampString(updates.starterCode, 15000),
      currentCode: clampString(updates.currentCode, 20000),
      constraints: clampString(updates.constraints, 2000),
      testCases: sanitizeTestCases(updates.testCases),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudProblem(uid: string, problemId: string): Promise<void> {
  const subPath = `problems/${problemId}/submissions`;
  try {
    const subQ = query(
      collection(db, 'problems', problemId, 'submissions'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const subSnap = await getDocs(subQ);
    for (const subDoc of subSnap.docs) {
      await deleteDoc(subDoc.ref);
    }
    await deleteDoc(doc(db, 'problems', problemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, subPath);
  }
}

export async function loadCloudSubmissions(
  uid: string,
  problemId: string
): Promise<Submission[]> {
  const path = `problems/${problemId}/submissions`;
  try {
    const q = query(
      collection(db, 'problems', problemId, 'submissions'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    const items: Submission[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        problemId: String(data.problemId ?? problemId),
        status: (data.status as SubmissionStatus) || 'Wrong Answer',
        passedCount: typeof data.passedCount === 'number' ? data.passedCount : 0,
        totalCount: typeof data.totalCount === 'number' ? data.totalCount : 1,
        runtimeMs: typeof data.runtimeMs === 'number' ? data.runtimeMs : 0,
        code: String(data.code ?? ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudSubmission(
  uid: string,
  problemId: string,
  payload: {
    status: SubmissionStatus;
    passedCount: number;
    totalCount: number;
    runtimeMs: number;
    code: string;
  }
): Promise<Submission> {
  const subId = makeSafeId('sub');
  const path = `problems/${problemId}/submissions/${subId}`;
  const docData = {
    ownerId: uid,
    problemId,
    status: payload.status,
    passedCount: Math.min(25, Math.max(0, Math.round(payload.passedCount))),
    totalCount: Math.min(25, Math.max(1, Math.round(payload.totalCount))),
    runtimeMs: Math.min(60000, Math.max(0, Math.round(payload.runtimeMs))),
    code: clampString(payload.code, 20000),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'problems', problemId, 'submissions', subId), docData);
    return {
      ...docData,
      id: subId,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
