import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signOut,
  type User,
} from 'firebase/auth';
import { AiChatBox } from './components/AiChatBox';
import { ProblemComposer } from './components/ProblemComposer';
import { ProgressView } from './components/ProgressView';
import { SolverWorkspace } from './components/SolverWorkspace';
import { StudentLoginModal } from './components/StudentLoginModal';
import { TopBar } from './components/TopBar';
import { createStarterProblems } from './data/starterProblems';
import { auth } from './lib/firebase';
import {
  createCloudProblem,
  createCloudSubmission,
  deleteCloudProblem,
  emptyStudentProfile,
  ensureUserProfile,
  getActivePhoneAccountKey,
  loadCloudProblems,
  loadCloudStudentProfile,
  loadLocalProblems,
  loadLocalStudentProfile,
  makeSafeId,
  normalizePhoneAccountKey,
  saveLocalProblems,
  saveLocalStudentProfile,
  saveLocalSubmission,
  setActivePhoneAccountKey,
  updateCloudCodeDraft,
  updateCloudProblemDefinition,
  updateCloudRunStatus,
} from './lib/problemService';
import type {
  AppView,
  Difficulty,
  ExecutionReport,
  Problem,
  ProblemStatus,
  StudentProfile,
  Submission,
  TestCase,
} from './types/dsa';

const THEME_STORAGE_KEY = 'algodraft_theme';

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function formatAuthErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the Sign-In popup. Please allow popups for this site and click Sign In again.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Sign-in window was closed before finishing. If your browser blocks embedded popups, open the app in a new tab or continue practicing locally.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    return `Domain "${window.location.hostname}" is not yet authorized in Firebase Auth. Continuing in local mode.`;
  }
  if (raw.includes('auth/cancelled-popup-request')) {
    return 'Another sign-in popup was already open. Please close it and try again.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Network error while signing in. Check your connection and try again.';
  }
  return raw || 'Unable to sign in right now. You can keep practicing locally.';
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [activeAccountKey, setActiveAccountKeyState] = useState<string>(() =>
    getActivePhoneAccountKey()
  );
  const [studentProfile, setStudentProfile] = useState<StudentProfile>(() => {
    const initialKey = getActivePhoneAccountKey();
    return initialKey
      ? loadLocalStudentProfile(initialKey)
      : loadLocalStudentProfile();
  });

  const [activeView, setActiveView] = useState<AppView>('workspace');
  const [problems, setProblems] = useState<Problem[]>([]);
  const [isLoadingProblems, setIsLoadingProblems] = useState(true);
  const [selectedProblemId, setSelectedProblemId] = useState<string>('');

  const codeDraftTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    async function initData() {
      setIsLoadingProblems(true);
      try {
        if (activeAccountKey) {
          const phoneProblems = loadLocalProblems(activeAccountKey);
          const phoneProfile = loadLocalStudentProfile(activeAccountKey);
          if (!cancelled) {
            setStudentProfile(phoneProfile);
            setProblems(phoneProblems);
            setSelectedProblemId((prev) =>
              phoneProblems.some((p) => p.id === prev)
                ? prev
                : phoneProblems[0]?.id ?? ''
            );
          }
        } else if (user) {
          const localForUser = loadLocalStudentProfile(user.uid);
          await ensureUserProfile(
            user.uid,
            localForUser.studentName || user.displayName || 'Student',
            localForUser.email || user.email || '',
            localForUser.phoneNumber || user.phoneNumber || '',
            Boolean(localForUser.phoneVerified || user.phoneNumber),
            localForUser.collegeName || ''
          );

          const cloudProfile = await loadCloudStudentProfile(user.uid);
          const mergedProfile: StudentProfile = {
            studentName:
              localForUser.studentName ||
              cloudProfile?.studentName ||
              user.displayName ||
              '',
            email:
              localForUser.email || cloudProfile?.email || user.email || '',
            phoneNumber:
              localForUser.phoneNumber ||
              cloudProfile?.phoneNumber ||
              user.phoneNumber ||
              '',
            phoneVerified: Boolean(
              localForUser.phoneVerified ||
                cloudProfile?.phoneVerified ||
                user.phoneNumber
            ),
            collegeName:
              localForUser.collegeName || cloudProfile?.collegeName || '',
            photoDataUrl: localForUser.photoDataUrl || '',
          };
          saveLocalStudentProfile(mergedProfile, user.uid);
          if (!cancelled) {
            setStudentProfile(mergedProfile);
          }

          let cloudProblems = await loadCloudProblems(user.uid);
          const seedFlagKey = `algodraft_cloud_seeded_${user.uid}`;
          if (cloudProblems.length === 0 && !localStorage.getItem(seedFlagKey)) {
            const starters = createStarterProblems(user.uid);
            const created: Problem[] = [];
            for (const s of starters) {
              const saved = await createCloudProblem(user.uid, {
                title: s.title,
                statement: s.statement,
                topic: s.topic,
                difficulty: s.difficulty,
                status: s.status,
                functionName: s.functionName,
                paramsText: s.paramsText,
                starterCode: s.starterCode,
                currentCode: s.currentCode,
                constraints: s.constraints,
                notes: s.notes,
                timeComplexity: s.timeComplexity,
                spaceComplexity: s.spaceComplexity,
                testCases: s.testCases,
                lastRuntimeMs: s.lastRuntimeMs,
              });
              created.push(saved);
            }
            localStorage.setItem(seedFlagKey, '1');
            cloudProblems = created;
          }
          if (!cancelled) {
            setProblems(cloudProblems);
            setSelectedProblemId((prev) =>
              cloudProblems.some((p) => p.id === prev)
                ? prev
                : cloudProblems[0]?.id ?? ''
            );
          }
        } else {
          const local = loadLocalProblems();
          const localProfile = loadLocalStudentProfile();
          if (!cancelled) {
            setStudentProfile(localProfile);
            setProblems(local);
            setSelectedProblemId((prev) =>
              local.some((p) => p.id === prev) ? prev : local[0]?.id ?? ''
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(formatAuthErrorMessage(err));
          const local = loadLocalProblems(activeAccountKey || undefined);
          setProblems(local);
          setSelectedProblemId((prev) =>
            local.some((p) => p.id === prev) ? prev : local[0]?.id ?? ''
          );
        }
      } finally {
        if (!cancelled) setIsLoadingProblems(false);
      }
    }

    initData();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeAccountKey]);

  const handleSubmitStudentLogin = async (profile: StudentProfile) => {
    if (isSigningIn) return;
    setAuthError('');
    setIsSigningIn(true);
    try {
      const nextKey = normalizePhoneAccountKey(profile.phoneNumber);
      if (!nextKey) {
        throw new Error('Please enter a valid 10-digit mobile number.');
      }

      const existing = loadLocalStudentProfile(nextKey);
      const mergedProfile: StudentProfile = {
        ...profile,
        photoDataUrl: profile.photoDataUrl || existing.photoDataUrl || '',
      };

      saveLocalStudentProfile(mergedProfile, nextKey);
      setActivePhoneAccountKey(nextKey);
      setStudentProfile(mergedProfile);
      setActiveAccountKeyState(nextKey);
      setIsLoginModalOpen(false);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError('');
    try {
      setActivePhoneAccountKey('');
      setActiveAccountKeyState('');
      if (auth.currentUser) {
        await signOut(auth);
      }
      saveLocalStudentProfile(emptyStudentProfile());
      setStudentProfile(emptyStudentProfile());
      setIsLoginModalOpen(false);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    }
  };

  const selectedProblem =
    problems.find((p) => p.id === selectedProblemId) ?? problems[0] ?? null;

  const isCloudWorkspace = Boolean(user && !activeAccountKey);

  const handleCodeChange = useCallback(
    (problemId: string, nextCode: string) => {
      setProblems((prev) => {
        const updated = prev.map((p) =>
          p.id === problemId
            ? { ...p, currentCode: nextCode, updatedAtMs: Date.now() }
            : p
        );
        if (!isCloudWorkspace) {
          saveLocalProblems(updated, activeAccountKey || undefined);
        }
        return updated;
      });

      if (isCloudWorkspace) {
        if (codeDraftTimerRef.current) {
          window.clearTimeout(codeDraftTimerRef.current);
        }
        codeDraftTimerRef.current = window.setTimeout(() => {
          updateCloudCodeDraft(problemId, nextCode);
        }, 1200);
      }
    },
    [isCloudWorkspace, activeAccountKey]
  );

  const handleCreateProblem = async (data: {
    title: string;
    statement: string;
    topic: string;
    difficulty: Difficulty;
    functionName: string;
    paramsText: string;
    starterCode: string;
    currentCode: string;
    constraints: string;
    testCases: TestCase[];
  }) => {
    if (isCloudWorkspace && user) {
      const created = await createCloudProblem(user.uid, {
        ...data,
        status: 'Unsolved',
        notes: '',
        timeComplexity: '',
        spaceComplexity: '',
        lastRuntimeMs: 0,
      });
      setProblems((prev) => [created, ...prev]);
      setSelectedProblemId(created.id);
      setActiveView('workspace');
    } else {
      const now = Date.now();
      const created: Problem = {
        id: makeSafeId('prob'),
        ownerId: activeAccountKey || 'local',
        ...data,
        status: 'Unsolved',
        notes: '',
        timeComplexity: '',
        spaceComplexity: '',
        lastRuntimeMs: 0,
        createdAtMs: now,
        updatedAtMs: now,
      };
      setProblems((prev) => {
        const next = [created, ...prev];
        saveLocalProblems(next, activeAccountKey || undefined);
        return next;
      });
      setSelectedProblemId(created.id);
      setActiveView('workspace');
    }
  };

  const handleUpdateProblem = async (
    problemId: string,
    updates: {
      title: string;
      statement: string;
      topic: string;
      difficulty: Difficulty;
      functionName: string;
      paramsText: string;
      starterCode: string;
      currentCode: string;
      constraints: string;
      testCases: TestCase[];
    }
  ) => {
    if (isCloudWorkspace) {
      await updateCloudProblemDefinition(problemId, updates);
    }
    setProblems((prev) => {
      const next = prev.map((p) =>
        p.id === problemId
          ? { ...p, ...updates, updatedAtMs: Date.now() }
          : p
      );
      if (!isCloudWorkspace) {
        saveLocalProblems(next, activeAccountKey || undefined);
      }
      return next;
    });
  };

  const handleDeleteProblem = async (problemId: string) => {
    if (isCloudWorkspace && user) {
      await deleteCloudProblem(user.uid, problemId);
    }
    setProblems((prev) => {
      const next = prev.filter((p) => p.id !== problemId);
      if (!isCloudWorkspace) {
        saveLocalProblems(next, activeAccountKey || undefined);
      }
      if (selectedProblemId === problemId) {
        setSelectedProblemId(next[0]?.id ?? '');
      }
      return next;
    });
  };

  const handleRecordExecution = async (
    problem: Problem,
    code: string,
    report: ExecutionReport
  ) => {
    if (codeDraftTimerRef.current) {
      window.clearTimeout(codeDraftTimerRef.current);
      codeDraftTimerRef.current = null;
    }

    let nextStatus: ProblemStatus = problem.status;
    if (report.status === 'Accepted' && report.isSubmission) {
      nextStatus = 'Solved';
    } else if (problem.status === 'Unsolved') {
      nextStatus = 'Attempted';
    }

    if (isCloudWorkspace && user) {
      await updateCloudRunStatus(
        problem.id,
        code,
        nextStatus,
        report.totalRuntimeMs
      );
      if (report.isSubmission) {
        await createCloudSubmission(user.uid, problem.id, {
          status: report.status,
          passedCount: report.passedCount,
          totalCount: report.totalCount,
          runtimeMs: report.totalRuntimeMs,
          code,
        });
      }
    } else if (report.isSubmission) {
      const sub: Submission = {
        id: makeSafeId('sub'),
        ownerId: activeAccountKey || 'local',
        problemId: problem.id,
        status: report.status,
        passedCount: report.passedCount,
        totalCount: report.totalCount,
        runtimeMs: report.totalRuntimeMs,
        code,
        createdAtMs: Date.now(),
      };
      saveLocalSubmission(problem.id, sub, activeAccountKey || undefined);
    }

    setProblems((prev) => {
      const next = prev.map((p) =>
        p.id === problem.id
          ? {
              ...p,
              currentCode: code,
              status: nextStatus,
              lastRuntimeMs: report.totalRuntimeMs,
              updatedAtMs: Date.now(),
            }
          : p
      );
      if (!isCloudWorkspace) {
        saveLocalProblems(next, activeAccountKey || undefined);
      }
      return next;
    });
  };

  return (
    <div className="h-screen flex flex-col algodraft-ambient-bg text-slate-900 dark:text-slate-100 overflow-hidden">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        user={user}
        activeAccountKey={activeAccountKey}
        studentProfile={studentProfile}
        authReady={authReady}
        isSigningIn={isSigningIn}
        onOpenLoginModal={() => setIsLoginModalOpen(true)}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
      />

      {authError && (
        <div
          role="alert"
          className="px-6 py-2.5 text-xs text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/70 border-b border-rose-200 dark:border-rose-800 flex items-center justify-between gap-4"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError('')}
            className="font-medium underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoadingProblems ? (
        <div className="flex-1 flex items-center justify-center p-8 bg-transparent">
          <div className="w-full max-w-md space-y-3">
            <div className="h-6 bg-slate-200/60 dark:bg-white/10 rounded animate-pulse w-2/3" />
            <div className="h-4 bg-slate-200/60 dark:bg-white/10 rounded animate-pulse w-full" />
            <div className="h-4 bg-slate-200/60 dark:bg-white/10 rounded animate-pulse w-5/6" />
          </div>
        </div>
      ) : (
        <>
          {activeView === 'workspace' && (
            <SolverWorkspace
              problems={problems}
              selectedProblem={selectedProblem}
              onSelectProblem={(id) => setSelectedProblemId(id)}
              onCreateNewClick={() => setActiveView('create')}
              onCodeChange={handleCodeChange}
              onUpdateProblem={handleUpdateProblem}
              onDeleteProblem={handleDeleteProblem}
              onRecordExecution={handleRecordExecution}
            />
          )}

          {activeView === 'create' && (
            <main className="flex-1 overflow-y-auto bg-transparent">
              <div className="max-w-3xl mx-auto px-6 py-8">
                <div className="bg-white/60 dark:bg-[#071316]/50 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 rounded-xl p-6 md:p-8">
                  <ProblemComposer
                    mode="create"
                    onSave={handleCreateProblem}
                    onCancel={() => setActiveView('workspace')}
                  />
                </div>
              </div>
            </main>
          )}

          {activeView === 'solved' && (
            <ProgressView
              problems={problems}
              onOpenProblem={(id) => {
                setSelectedProblemId(id);
                setActiveView('workspace');
              }}
              onCreateNew={() => setActiveView('create')}
            />
          )}
        </>
      )}

      <StudentLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        activeAccountKey={activeAccountKey}
        initialProfile={studentProfile}
        isSubmitting={isSigningIn}
        onSubmitStudentLogin={handleSubmitStudentLogin}
        onSignOut={handleSignOut}
      />

      <AiChatBox activeProblem={selectedProblem} />

      <footer className="px-4 sm:px-6 h-8 bg-white/55 dark:bg-[#071316]/65 backdrop-blur-xl border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4 text-[11px] text-slate-600 dark:text-slate-300/85 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center bg-white/95 rounded px-1 py-0.5 border border-slate-200/70 shrink-0">
            <img
              src="/assets/aistudio/tcs_logo_cropped-removebg-preview_8334b4c5.png"
              alt="TheCodeSpark logo"
              className="h-3.5 w-auto object-contain"
            />
          </span>
          <span className="truncate font-medium">
            Crafted by{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              TheCodeSpark Technologies Private Limited
            </strong>
          </span>
        </div>
        <span className="hidden sm:inline text-slate-500 dark:text-slate-400 shrink-0">
          © {new Date().getFullYear()} TheCodeSpark Technologies Private Limited
        </span>
      </footer>
    </div>
  );
}
