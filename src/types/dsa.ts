export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type ProblemStatus = 'Unsolved' | 'Attempted' | 'Solved';

export type SubmissionStatus =
  | 'Accepted'
  | 'Wrong Answer'
  | 'Runtime Error'
  | 'Time Limit Exceeded';

export type AppView = 'workspace' | 'create' | 'solved';

export interface StudentProfile {
  studentName: string;
  phoneNumber: string;
  phoneVerified: boolean;
  collegeName: string;
  email: string;
  photoDataUrl: string;
}

export interface TestCase {
  id: string;
  argsText: string;
  expectedText: string;
  explanation: string;
}

export interface Problem {
  id: string;
  ownerId: string;
  title: string;
  statement: string;
  topic: string;
  difficulty: Difficulty;
  status: ProblemStatus;
  functionName: string;
  paramsText: string;
  starterCode: string;
  currentCode: string;
  constraints: string;
  notes: string;
  timeComplexity: string;
  spaceComplexity: string;
  testCases: TestCase[];
  lastRuntimeMs: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Submission {
  id: string;
  ownerId: string;
  problemId: string;
  status: SubmissionStatus;
  passedCount: number;
  totalCount: number;
  runtimeMs: number;
  code: string;
  createdAtMs: number;
}

export interface TestRunCaseResult {
  caseId: string;
  caseIndex: number;
  argsText: string;
  expectedText: string;
  actualText: string;
  hasExpected: boolean;
  passed: boolean;
  error?: string;
  logs: string[];
  runtimeMs: number;
}

export interface ExecutionReport {
  status: SubmissionStatus;
  passedCount: number;
  totalCount: number;
  totalRuntimeMs: number;
  results: TestRunCaseResult[];
  compileError?: string;
  isSubmission: boolean;
  outputOnlyMode?: boolean;
}

export const DSA_TOPICS = [
  'Arrays',
  'Strings',
  'Hash Map',
  'Two Pointers',
  'Sliding Window',
  'Stack & Queue',
  'Linked List',
  'Trees & Graphs',
  'Recursion & DP',
  'Math & Logic',
  'Custom',
] as const;
