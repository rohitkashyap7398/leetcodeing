import { useState } from 'react';
import { Plus, RefreshCw, Trash2, Check, X, ChevronDown, ChevronUp } from 'lucide-react';
import { buildStarterTemplate } from '../data/starterProblems';
import { getProblemPoints } from '../lib/scoring';
import { DSA_TOPICS, type Difficulty, type Problem, type TestCase } from '../types/dsa';

interface ProblemComposerProps {
  mode: 'create' | 'edit';
  initialProblem?: Problem;
  onSave: (data: {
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
  }) => Promise<void> | void;
  onCancel?: () => void;
  onDelete?: () => Promise<void> | void;
}

export function ProblemComposer({
  mode,
  initialProblem,
  onSave,
  onCancel,
  onDelete,
}: ProblemComposerProps) {
  const [title, setTitle] = useState(initialProblem?.title ?? '');
  const [statement, setStatement] = useState(initialProblem?.statement ?? '');
  const [topic, setTopic] = useState(initialProblem?.topic ?? 'Arrays');
  const [difficulty, setDifficulty] = useState<Difficulty>(
    initialProblem?.difficulty ?? 'Easy'
  );
  const [functionName, setFunctionName] = useState(
    initialProblem?.functionName ?? 'solve'
  );
  const [paramsText, setParamsText] = useState(
    initialProblem?.paramsText ?? 'input'
  );
  const [starterCode, setStarterCode] = useState(
    initialProblem?.starterCode ??
      buildStarterTemplate(
        initialProblem?.functionName ?? 'solve',
        initialProblem?.paramsText ?? 'input'
      )
  );
  const [constraints, setConstraints] = useState(
    initialProblem?.constraints ?? ''
  );
  const [testCases, setTestCases] = useState<TestCase[]>(
    initialProblem?.testCases && initialProblem.testCases.length > 0
      ? initialProblem.testCases
      : [
          {
            id: `tc_${Date.now()}`,
            argsText: '[1, 2, 3]',
            expectedText: '',
            explanation: '',
          },
        ]
  );

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleRegenerateStarter = () => {
    setStarterCode(buildStarterTemplate(functionName, paramsText));
  };

  const handleAddTestCase = () => {
    if (testCases.length >= 25) return;
    setTestCases((prev) => [
      ...prev,
      {
        id: `tc_${Date.now()}_${prev.length + 1}`,
        argsText: '',
        expectedText: '',
        explanation: '',
      },
    ]);
  };

  const handleUpdateTestCase = (
    id: string,
    field: keyof TestCase,
    value: string
  ) => {
    setTestCases((prev) =>
      prev.map((tc) => (tc.id === id ? { ...tc, [field]: value } : tc))
    );
  };

  const handleRemoveTestCase = (id: string) => {
    if (testCases.length <= 1) return;
    setTestCases((prev) => prev.filter((tc) => tc.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanStatement = statement.trim();
    const cleanFn = functionName.trim() || 'solve';

    if (!cleanTitle) {
      setErrorMsg('Please enter a short title for your question.');
      return;
    }
    if (!cleanStatement) {
      setErrorMsg('Please write your question sentence.');
      return;
    }
    if (!/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(cleanFn)) {
      setErrorMsg(
        'Function name must start with a letter and have no spaces (e.g. solve).'
      );
      return;
    }

    const validCases = testCases.filter((tc) => tc.argsText.trim() !== '');
    const finalCases =
      validCases.length > 0
        ? validCases
        : [
            {
              id: `tc_${Date.now()}`,
              argsText: '10, 20',
              expectedText: '',
              explanation: '',
            },
          ];

    setIsSaving(true);
    try {
      const nextStarter =
        starterCode.trim() || buildStarterTemplate(cleanFn, paramsText);
      const nextCurrent =
        mode === 'create'
          ? nextStarter
          : initialProblem?.currentCode ?? nextStarter;

      await onSave({
        title: cleanTitle,
        statement: cleanStatement,
        topic,
        difficulty,
        functionName: cleanFn,
        paramsText: paramsText.trim() || 'input',
        starterCode: nextStarter,
        currentCode: nextCurrent,
        constraints: constraints.trim(),
        testCases: finalCases,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save question.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {mode === 'create' && (
        <div className="pb-4 border-b border-slate-200/70 dark:border-white/10">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            Write a New Question
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Write your own sentence below, then solve it with JavaScript to earn points and stars.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 text-sm text-rose-800 dark:text-rose-200 bg-rose-50/80 dark:bg-rose-950/60 backdrop-blur-md border border-rose-200/70 dark:border-rose-500/30 rounded-lg"
        >
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <label
            htmlFor="problem-title"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Question Title
          </label>
          <input
            id="problem-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder="e.g. Sum of Two Numbers"
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white/55 dark:bg-black/25 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
          />
        </div>

        <div>
          <label
            htmlFor="problem-topic"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Topic
          </label>
          <select
            id="problem-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white/55 dark:bg-black/25 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
          >
            {DSA_TOPICS.map((t) => (
              <option key={t} value={t} className="bg-white dark:bg-[#08161a] text-slate-900 dark:text-slate-100">
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
          Difficulty & Reward
        </span>
        <div className="inline-flex p-1 bg-white/45 dark:bg-black/25 backdrop-blur-md rounded-lg border border-slate-200/70 dark:border-white/10 w-full sm:w-auto">
          {(['Easy', 'Medium', 'Hard'] as Difficulty[]).map((level) => {
            const active = difficulty === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setDifficulty(level)}
                className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white/85 dark:bg-white/15 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {level} · {getProblemPoints(level)} pts
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label
          htmlFor="problem-statement"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
        >
          Write Your Question Sentence
        </label>
        <textarea
          id="problem-statement"
          rows={5}
          value={statement}
          onChange={(e) => setStatement(e.target.value)}
          maxLength={10000}
          placeholder="Example: Given an array of numbers, find the largest number and return it."
          className="w-full px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 leading-relaxed bg-white/55 dark:bg-black/25 backdrop-blur-md border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70 resize-y"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Sample Input & Expected Answer (Optional)
          </span>
          <button
            type="button"
            onClick={handleAddTestCase}
            disabled={testCases.length >= 25}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/60 dark:bg-white/10 backdrop-blur-md border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/15 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Case
          </button>
        </div>

        <div className="divide-y divide-slate-200/70 dark:divide-white/10 border border-slate-200/70 dark:border-white/10 rounded-xl bg-white/45 dark:bg-black/20 backdrop-blur-md overflow-hidden">
          {testCases.map((tc, index) => (
            <div key={tc.id} className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  Example {index + 1}
                </span>
                {testCases.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTestCase(tc.id)}
                    aria-label={`Remove example ${index + 1}`}
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Input
                  </label>
                  <input
                    type="text"
                    value={tc.argsText}
                    onChange={(e) =>
                      handleUpdateTestCase(tc.id, 'argsText', e.target.value)
                    }
                    placeholder="e.g. [1, 2, 3]"
                    className="w-full px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white/60 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Expected Answer (Optional)
                  </label>
                  <input
                    type="text"
                    value={tc.expectedText}
                    onChange={(e) =>
                      handleUpdateTestCase(tc.id, 'expectedText', e.target.value)
                    }
                    placeholder="Leave blank to see your output"
                    className="w-full px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white/60 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Optional Advanced Settings collapsed by default for freshers */}
      <div className="border border-slate-200/70 dark:border-white/10 rounded-xl overflow-hidden bg-white/40 dark:bg-black/20 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300 bg-white/45 dark:bg-white/5 hover:bg-white/65 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <span>Optional: Custom Function Name & Starter Code</span>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>

        {showAdvanced && (
          <div className="p-4 space-y-4 bg-white/40 dark:bg-black/20 border-t border-slate-200/70 dark:border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="problem-fn"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Function Name
                </label>
                <input
                  id="problem-fn"
                  type="text"
                  value={functionName}
                  onChange={(e) => setFunctionName(e.target.value)}
                  maxLength={64}
                  placeholder="solve"
                  className="w-full px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white/60 dark:bg-black/30 border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
                />
              </div>
              <div>
                <label
                  htmlFor="problem-params"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Parameters
                </label>
                <input
                  id="problem-params"
                  type="text"
                  value={paramsText}
                  onChange={(e) => setParamsText(e.target.value)}
                  maxLength={200}
                  placeholder="input"
                  className="w-full px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white/60 dark:bg-black/30 border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="problem-constraints"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Constraints (Optional)
              </label>
              <input
                id="problem-constraints"
                type="text"
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                maxLength={2000}
                placeholder="e.g. 1 <= n <= 1000"
                className="w-full px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white/60 dark:bg-black/30 border border-slate-200/70 dark:border-white/10 rounded-lg focus:outline-none focus:border-sky-600 dark:focus:border-orange-400/70"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="problem-starter"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Starter Code
                </label>
                <button
                  type="button"
                  onClick={handleRegenerateStarter}
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 dark:text-orange-300 hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync Signature
                </button>
              </div>
              <textarea
                id="problem-starter"
                rows={4}
                value={starterCode}
                onChange={(e) => setStarterCode(e.target.value)}
                className="w-full px-3 py-2.5 text-xs font-mono text-slate-100 bg-black/50 border border-white/10 rounded-lg focus:outline-none focus:border-orange-400/70 resize-y"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200/70 dark:border-white/10">
        <div>
          {mode === 'edit' && onDelete && (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                  Delete this question?
                </span>
                <button
                  type="button"
                  onClick={onDelete}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white/60 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )
          )}
        </div>

        <div className="flex items-center gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white/60 dark:bg-white/10 backdrop-blur-md border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/15 transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-500 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            {isSaving
              ? 'Saving...'
              : mode === 'create'
              ? 'Save & Start Solving'
              : 'Save Changes'}
          </button>
        </div>
      </div>
    </form>
  );
}
