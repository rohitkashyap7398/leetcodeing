import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  FileText,
  PanelLeft,
  Play,
  Plus,
  Send,
  Star,
  XCircle,
} from 'lucide-react';
import { runCodeInSandbox } from '../lib/codeRunner';
import { calculateScoreSummary, getProblemPoints } from '../lib/scoring';
import type {
  Difficulty,
  ExecutionReport,
  Problem,
  TestCase,
} from '../types/dsa';
import { CodeEditor } from './CodeEditor';
import { ProblemComposer } from './ProblemComposer';
import { ToyMascot, type ToyMood } from './ToyMascot';

interface SolverWorkspaceProps {
  problems: Problem[];
  selectedProblem: Problem | null;
  onSelectProblem: (problemId: string) => void;
  onCreateNewClick: () => void;
  onCodeChange: (problemId: string, nextCode: string) => void;
  onUpdateProblem: (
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
  ) => Promise<void> | void;
  onDeleteProblem: (problemId: string) => Promise<void> | void;
  onRecordExecution: (
    problem: Problem,
    code: string,
    report: ExecutionReport
  ) => Promise<void> | void;
}

type LeftTab = 'statement' | 'edit';
type SidebarFilter = 'all' | 'solved';

export function SolverWorkspace({
  problems,
  selectedProblem,
  onSelectProblem,
  onCreateNewClick,
  onCodeChange,
  onUpdateProblem,
  onDeleteProblem,
  onRecordExecution,
}: SolverWorkspaceProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarFilter, setSidebarFilter] = useState<SidebarFilter>('all');
  const [leftTab, setLeftTab] = useState<LeftTab>('statement');
  const [activeCaseIdx, setActiveCaseIdx] = useState(0);
  const [activeResultIdx, setActiveResultIdx] = useState(0);

  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<ExecutionReport | null>(null);
  const [earnedReward, setEarnedReward] = useState<{
    points: number;
    alreadySolved: boolean;
  } | null>(null);

  useEffect(() => {
    setLeftTab('statement');
    setActiveCaseIdx(0);
    setActiveResultIdx(0);
    setReport(null);
    setEarnedReward(null);
  }, [selectedProblem?.id]);

  if (!selectedProblem) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-transparent">
        <div className="max-w-md w-full bg-white/60 dark:bg-[#071316]/55 backdrop-blur-xl border border-slate-200/70 dark:border-white/10 rounded-xl p-8 text-center">
          <FileText className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
            No questions yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
            Write your own question sentence and solve it with JavaScript to earn points and stars.
          </p>
          <button
            type="button"
            onClick={onCreateNewClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-500 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Write First Question
          </button>
        </div>
      </div>
    );
  }

  const solvedProblems = problems.filter((p) => p.status === 'Solved');
  const visibleSidebarProblems =
    sidebarFilter === 'solved' ? solvedProblems : problems;
  const currentIdx = problems.findIndex((p) => p.id === selectedProblem.id);
  const scoreSummary = calculateScoreSummary(problems);
  const problemPoints = getProblemPoints(selectedProblem.difficulty);

  const handleRun = async (isSubmission: boolean) => {
    if (isRunning) return;
    setIsRunning(true);
    setEarnedReward(null);
    try {
      const wasSolvedBefore = selectedProblem.status === 'Solved';
      const execReport = await runCodeInSandbox({
        code: selectedProblem.currentCode,
        functionName: selectedProblem.functionName,
        testCases: selectedProblem.testCases,
        isSubmission,
      });
      setReport(execReport);
      setActiveResultIdx(0);
      if (isSubmission && execReport.status === 'Accepted') {
        setEarnedReward({
          points: problemPoints,
          alreadySolved: wasSolvedBefore,
        });
      }
      await onRecordExecution(selectedProblem, selectedProblem.currentCode, execReport);
    } finally {
      setIsRunning(false);
    }
  };

  const renderStatusLabel = (status: Problem['status']) => {
    if (status === 'Solved') {
      return (
        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Solved
        </span>
      );
    }
    if (status === 'Attempted') {
      return (
        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
          <Clock className="w-3.5 h-3.5" />
          Attempted
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
        <Circle className="w-3.5 h-3.5" />
        Unsolved
      </span>
    );
  };

  const activeCase =
    selectedProblem.testCases[activeCaseIdx] ?? selectedProblem.testCases[0];
  const activeResult = report?.results[activeResultIdx];

  let toyMood: ToyMood = 'idle';
  let toyMessage = 'Write your code and click Run!';
  if (isRunning) {
    toyMood = 'running';
    toyMessage = 'Checking your code...';
  } else if (report) {
    if (report.compileError || report.status !== 'Accepted') {
      toyMood = 'happy';
      toyMessage = report.compileError
        ? 'Haha! Code error! Look at my hand waving at you!'
        : 'Oops! Wrong answer — I am cheering you on!';
    } else if (report.isSubmission) {
      toyMood = 'sad';
      toyMessage = `Aww, you solved it (+${problemPoints} pts)! Now I feel sad...`;
    } else {
      toyMood = 'sad';
      toyMessage = 'Answer matched! Now I am getting sad...';
    }
  }

  return (
    <div className="flex-1 flex min-h-0 bg-transparent overflow-hidden relative">
      {sidebarOpen && (
        <aside
          aria-label="Question list"
          className="w-64 bg-white/55 dark:bg-[#071316]/45 backdrop-blur-xl border-r border-slate-200/70 dark:border-white/10 flex flex-col shrink-0 hidden lg:flex"
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                My Questions
              </span>
              <button
                type="button"
                onClick={onCreateNewClick}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-1.5 border-t border-slate-200/60 dark:border-white/10 tabular-nums">
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-400">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {scoreSummary.solvedStars}{' '}
                {scoreSummary.solvedStars === 1 ? 'Star' : 'Stars'}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {scoreSummary.totalPoints} pts
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-white/45 dark:bg-black/30 rounded-lg border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setSidebarFilter('all')}
                className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors tabular-nums cursor-pointer ${
                  sidebarFilter === 'all'
                    ? 'bg-white/85 dark:bg-white/15 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                All ({problems.length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarFilter('solved')}
                className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors tabular-nums cursor-pointer ${
                  sidebarFilter === 'solved'
                    ? 'bg-white/85 dark:bg-white/15 text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Solved ({solvedProblems.length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200/50 dark:divide-white/10">
            {visibleSidebarProblems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                No solved questions yet. Solve any question and click Submit to add it here.
              </div>
            ) : (
              visibleSidebarProblems.map((prob, index) => {
                const isSelected = prob.id === selectedProblem.id;
                return (
                  <button
                    key={prob.id}
                    type="button"
                    onClick={() => onSelectProblem(prob.id)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-sky-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`text-sm leading-snug line-clamp-2 ${
                          isSelected
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <span className="tabular-nums text-slate-400 dark:text-slate-500 mr-1.5">
                          {index + 1}.
                        </span>
                        {prob.title}
                      </span>
                      {prob.status === 'Solved' && (
                        <CheckCircle2
                          aria-label="Solved"
                          className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        />
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={
                          prob.difficulty === 'Easy'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : prob.difficulty === 'Medium'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        {prob.difficulty}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {getProblemPoints(prob.difficulty)} pts
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="px-3 pb-2 pt-1 shrink-0">
            <ToyMascot mood={toyMood} message={toyMessage} />
          </div>
        </aside>
      )}

      {!sidebarOpen && (
        <div className="fixed bottom-10 left-3 z-30 w-24 hidden lg:block pointer-events-none">
          <ToyMascot mood={toyMood} message={toyMessage} compact />
        </div>
      )}

      <div className="fixed bottom-10 left-3 z-30 w-20 lg:hidden pointer-events-none">
        <ToyMascot mood={toyMood} message={toyMessage} compact />
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0">
        {/* Left Pane: Just Question & Edit */}
        <section
          aria-label="Question details"
          className="lg:w-[44%] flex flex-col min-h-0 bg-white/50 dark:bg-[#071316]/40 backdrop-blur-xl border-b lg:border-b-0 lg:border-r border-slate-200/70 dark:border-white/10"
        >
          <div className="px-4 h-11 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4 shrink-0 bg-white/40 dark:bg-black/20">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Toggle question sidebar"
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-white/10 rounded-md transition-colors mr-1 shrink-0 cursor-pointer"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              {(
                [
                  { id: 'statement', label: 'Question' },
                  { id: 'edit', label: 'Edit' },
                ] as { id: LeftTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeftTab(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    leftTab === tab.id
                      ? 'bg-white/85 dark:bg-white/15 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200/70 dark:border-white/15'
                      : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => {
                  if (currentIdx > 0) onSelectProblem(problems[currentIdx - 1].id);
                }}
                aria-label="Previous question"
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-30 rounded-md cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={currentIdx < 0 || currentIdx >= problems.length - 1}
                onClick={() => {
                  if (currentIdx < problems.length - 1) {
                    onSelectProblem(problems[currentIdx + 1].id);
                  }
                }}
                aria-label="Next question"
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 disabled:opacity-30 rounded-md cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {leftTab === 'statement' && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
                    {selectedProblem.title}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span
                      className={`font-medium ${
                        selectedProblem.difficulty === 'Easy'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : selectedProblem.difficulty === 'Medium'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {selectedProblem.difficulty}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200">
                      +{problemPoints} pts
                    </span>
                    <span aria-hidden="true">·</span>
                    {renderStatusLabel(selectedProblem.status)}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                    {selectedProblem.statement}
                  </div>
                </div>

                {selectedProblem.testCases.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Sample Input & Output
                    </h2>
                    <div className="space-y-2.5">
                      {selectedProblem.testCases.slice(0, 2).map((tc, idx) => (
                        <div
                          key={tc.id}
                          className="p-3.5 bg-white/50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-xl space-y-1 text-xs font-mono text-slate-800 dark:text-slate-200"
                        >
                          <div className="text-slate-500 dark:text-slate-400 font-sans font-medium mb-1">
                            Example {idx + 1}
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400">
                              Input:{' '}
                            </span>
                            <span>{tc.argsText}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 dark:text-slate-400">
                              Answer:{' '}
                            </span>
                            <span
                              className={
                                tc.expectedText.trim()
                                  ? ''
                                  : 'text-slate-400 dark:text-slate-500 italic font-sans'
                              }
                            >
                              {tc.expectedText.trim() ||
                                'Click Run to see your answer'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'edit' && (
              <ProblemComposer
                key={selectedProblem.id}
                mode="edit"
                initialProblem={selectedProblem}
                onSave={async (updates) => {
                  await onUpdateProblem(selectedProblem.id, updates);
                  setLeftTab('statement');
                }}
                onCancel={() => setLeftTab('statement')}
                onDelete={() => onDeleteProblem(selectedProblem.id)}
              />
            )}
          </div>
        </section>

        {/* Right Pane: Code Editor + Single Clean Answer Box */}
        <section
          aria-label="Code editor and answer output"
          className="lg:w-[56%] flex flex-col min-h-[540px] lg:min-h-0"
        >
          <div className="flex-[3] min-h-[260px] border-b border-slate-200/70 dark:border-white/10 overflow-hidden">
            <CodeEditor
              code={selectedProblem.currentCode}
              onChange={(nextCode) => onCodeChange(selectedProblem.id, nextCode)}
              onReset={() =>
                onCodeChange(selectedProblem.id, selectedProblem.starterCode)
              }
              onRunShortcut={() => handleRun(false)}
              onSubmitShortcut={() => handleRun(true)}
              functionName={selectedProblem.functionName}
            />
          </div>

          <div className="flex-[2] min-h-[220px] flex flex-col bg-white/50 dark:bg-[#071316]/45 backdrop-blur-xl">
            <div className="px-4 h-12 border-b border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4 shrink-0 bg-white/40 dark:bg-black/20">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Answer & Output
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleRun(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-100 bg-white/70 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/90 dark:hover:bg-white/20 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  {isRunning ? 'Running...' : 'Run'}
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => handleRun(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-500 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {!report ? (
                <div className="space-y-3">
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Write your solution above (for example{' '}
                    <code className="font-mono text-slate-900 dark:text-slate-200">
                      console.log(a + b)
                    </code>{' '}
                    or inside{' '}
                    <code className="font-mono text-slate-900 dark:text-slate-200">
                      {selectedProblem.functionName}()
                    </code>
                    ), then click <strong>Run</strong> to see your answer or{' '}
                    <strong>Submit</strong> to earn{' '}
                    <strong className="tabular-nums">+{problemPoints} pts</strong>.
                  </div>

                  {activeCase && (
                    <div className="p-3 bg-white/50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400 font-medium">
                          Sample Input
                        </span>
                        {selectedProblem.testCases.length > 1 && (
                          <div className="flex items-center gap-1">
                            {selectedProblem.testCases.map((tc, idx) => (
                              <button
                                key={tc.id}
                                type="button"
                                onClick={() => setActiveCaseIdx(idx)}
                                className={`px-2 py-0.5 text-xs rounded tabular-nums cursor-pointer ${
                                  activeCaseIdx === idx
                                    ? 'bg-slate-900 dark:bg-sky-600 text-white'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                              >
                                {idx + 1}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="font-mono text-slate-900 dark:text-slate-100">
                        {activeCase.argsText}
                      </div>
                    </div>
                  )}
                </div>
              ) : report.compileError ? (
                <div className="p-4 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-800 dark:text-rose-300">
                    <XCircle className="w-4 h-4" />
                    Error in Code
                  </div>
                  <pre className="text-xs font-mono text-rose-700 dark:text-rose-300 whitespace-pre-wrap pt-1">
                    {report.compileError}
                  </pre>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {report.status === 'Accepted' ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        {report.outputOnlyMode && !report.isSubmission
                          ? 'Answer Ready'
                          : 'Accepted'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700 dark:text-rose-400">
                        <XCircle className="w-4 h-4" />
                        {report.status}
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className="text-slate-300 dark:text-slate-700"
                    >
                      ·
                    </span>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {report.totalRuntimeMs} ms
                    </span>
                  </div>

                  {earnedReward && (
                    <div className="px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="inline-flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
                        <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
                        {earnedReward.alreadySolved ? (
                          <span>
                            Solved again ({earnedReward.points} pts already earned)
                          </span>
                        ) : (
                          <span>
                            Solved! +{earnedReward.points} pts & +1 Star earned — added to Solved list
                          </span>
                        )}
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {scoreSummary.totalPoints} pts · {scoreSummary.solvedStars} ★
                      </span>
                    </div>
                  )}

                  {report.results.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {report.results.map((res, idx) => (
                        <button
                          key={res.caseId}
                          type="button"
                          onClick={() => setActiveResultIdx(idx)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md border transition-colors tabular-nums cursor-pointer ${
                            activeResultIdx === idx
                              ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-600'
                              : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {res.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-500" />
                          )}
                          Case {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}

                  {activeResult && (
                    <div className="space-y-2.5 text-xs">
                      {activeResult.error && (
                        <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-lg font-mono text-rose-800 dark:text-rose-300">
                          {activeResult.error}
                        </div>
                      )}

                      <div
                        className={`grid grid-cols-1 gap-2.5 ${
                          activeResult.hasExpected
                            ? 'sm:grid-cols-2'
                            : 'sm:grid-cols-1'
                        }`}
                      >
                        <div>
                          <div className="text-slate-500 dark:text-slate-400 mb-1">
                            Your Answer
                          </div>
                          <pre
                            className={`p-3 border rounded-lg font-mono text-sm overflow-x-auto ${
                              activeResult.passed
                                ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                                : 'bg-rose-50/60 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                            }`}
                          >
                            {activeResult.actualText}
                          </pre>
                        </div>
                        {activeResult.hasExpected && (
                          <div>
                            <div className="text-slate-500 dark:text-slate-400 mb-1">
                              Expected Answer
                            </div>
                            <pre className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg font-mono text-sm text-slate-800 dark:text-slate-200 overflow-x-auto">
                              {activeResult.expectedText}
                            </pre>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
